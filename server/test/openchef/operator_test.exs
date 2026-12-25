defmodule OpenChef.OperatorTest do
  use OpenChef.DataCase, async: true

  import OpenChef.AccountsFixtures

  alias OpenChef.{Accounts, Operator, Pantries, Settings}
  alias OpenChef.Accounts.{Household, LoginCode, Scope, User, UserToken}

  defp count(schema), do: Repo.aggregate(schema, :count)

  describe "invite" do
    test "adds a person who can then sign in, with a household of their own" do
      email = unique_user_email()
      other = user_fixture()

      assert {:ok, message} = Operator.run("invite", [email])
      assert message =~ email

      user = Accounts.get_user_by_email(email)
      assert user.household_id != other.household_id

      code = Accounts.create_login_code(user)
      assert {:ok, _} = Accounts.log_in_with_code(email, code)
    end

    test "an address that is already a user, in any case, changes nothing" do
      user = user_fixture()
      before = {count(User), count(Household)}

      assert {:error, message} = Operator.run("invite", [String.upcase(user.email)])
      assert message =~ "already a user"
      assert {count(User), count(Household)} == before
    end

    test "something that isn't an address changes nothing" do
      before = {count(User), count(Household)}

      assert {:error, message} = Operator.run("invite", ["ana"])
      assert message =~ "isn't a valid email address"
      assert {count(User), count(Household)} == before
    end
  end

  describe "sign-out" do
    test "ends every session and any unused code, and keeps the data" do
      user = user_fixture()
      scope = Scope.for_user(user)
      {:ok, _} = Pantries.update_pantry(scope, %{text: "rice"})
      {phone, _} = Accounts.create_api_token(user)
      {laptop, _} = Accounts.create_api_token(user)
      code = Accounts.create_login_code(user)
      {other, _} = Accounts.create_api_token(user_fixture())

      assert {:ok, message} = Operator.run("sign-out", [user.email])
      assert message =~ "2 sessions"

      refute Accounts.get_user_by_api_token(phone)
      refute Accounts.get_user_by_api_token(laptop)
      assert Accounts.get_user_by_api_token(other)
      assert {:error, :invalid_code} = Accounts.log_in_with_code(user.email, code)

      new_code = Accounts.create_login_code(user)
      assert {:ok, _} = Accounts.log_in_with_code(user.email, new_code)
      assert Pantries.get_pantry(scope).text == "rice"
    end
  end

  describe "remove" do
    test "a person alone in their household goes with all their data, pending code included" do
      kept = user_fixture()
      user = user_fixture()
      scope = Scope.for_user(user)
      {:ok, _} = Pantries.update_pantry(scope, %{text: "rice"})
      {:ok, _} = Settings.update_settings(scope, %{household_size: 3})
      {token, _} = Accounts.create_api_token(user)
      Accounts.create_login_code(user)

      Repo.insert!(%OpenChef.AI.Allowance{
        household_id: user.household_id,
        day: Date.utc_today(),
        requests: 4
      })

      assert {:ok, message} = Operator.run("remove", [user.email])
      assert message =~ "household's data"

      refute Accounts.get_user_by_api_token(token)
      refute Repo.get(Household, user.household_id)
      for schema <- [Pantries.Pantry, Settings.HouseholdSettings], do: assert(count(schema) == 0)
      for schema <- [LoginCode, UserToken, OpenChef.AI.Allowance], do: assert(count(schema) == 0)
      assert Accounts.get_user_by_email(kept.email)
    end

    test "a shared household keeps its data" do
      user = user_fixture()
      {:ok, _} = Pantries.update_pantry(Scope.for_user(user), %{text: "rice"})

      partner =
        %User{household_id: user.household_id}
        |> User.registration_changeset(valid_user_attributes())
        |> Repo.insert!()

      assert {:ok, message} = Operator.run("remove", [user.email])
      assert message =~ "Someone else"

      refute Accounts.get_user_by_email(user.email)
      assert Pantries.get_pantry(Scope.for_user(partner)).text == "rice"
    end
  end

  describe "users" do
    defp line(user) do
      {:ok, table} = Operator.run("users", [])
      table |> String.split("\n") |> Enum.find(&(&1 =~ user.email))
    end

    defp set_dates(user, dates),
      do: Repo.update_all(from(u in User, where: u.id == ^user.id), set: dates)

    test "says when nobody has been added" do
      assert {:ok, "No users yet" <> _} = Operator.run("users", [])
    end

    test "lists everyone, newest first" do
      older = user_fixture()
      set_dates(older, inserted_at: ~U[2026-01-02 10:00:00Z])
      newer = user_fixture()

      {:ok, table} = Operator.run("users", [])
      assert [first, second] = String.split(table, "\n")
      assert first =~ newer.email
      assert second =~ older.email
      assert second =~ "added 2026-01-02"
    end

    test "someone who never signed in, even with an unused code, is not signed in yet" do
      user = user_fixture()
      assert line(user) =~ "not signed in yet"

      Accounts.create_login_code(user)
      Accounts.log_in_with_code(user.email, "wrong")
      assert line(user) =~ "not signed in yet"
    end

    test "keeps the first and latest sign-in after a logout" do
      user = user_fixture()
      {:ok, _} = Accounts.log_in_with_code(user.email, Accounts.create_login_code(user))

      set_dates(user,
        first_signed_in_at: ~U[2026-01-02 10:00:00Z],
        last_signed_in_at: ~U[2026-01-02 10:00:00Z]
      )

      {:ok, {_, token, _}} =
        Accounts.log_in_with_code(user.email, Accounts.create_login_code(user))

      Accounts.delete_api_token(token)

      today = Date.to_iso8601(Date.utc_today())
      assert line(user) =~ "first signed in 2026-01-02  last signed in #{today}"
    end

    test "renewing a session changes neither date" do
      user = user_fixture()
      {token, _} = Accounts.create_api_token(user)

      dates = [
        first_signed_in_at: ~U[2026-01-02 10:00:00Z],
        last_signed_in_at: ~U[2026-02-03 10:00:00Z]
      ]

      set_dates(user, dates)

      {:ok, _} = Accounts.refresh_api_token(token)
      assert line(user) =~ "first signed in 2026-01-02  last signed in 2026-02-03"
    end
  end

  for name <- ["sign-out", "remove"] do
    test "#{name} on an unknown address says so and changes nothing" do
      user = user_fixture()
      {token, _} = Accounts.create_api_token(user)

      assert {:error, message} = Operator.run(unquote(name), ["nobody@example.com"])
      assert message =~ "isn't a user"
      assert Accounts.get_user_by_api_token(token)
    end
  end

  test "a command without an address shows how to use it" do
    for name <- ["invite", "sign-out", "remove"] do
      assert {:error, "Usage: bin/" <> _} = Operator.run(name, [])
      assert {:error, "Usage: bin/" <> _} = Operator.run(name, ["a@example.com", "b@example.com"])
    end
  end
end
