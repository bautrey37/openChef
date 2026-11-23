defmodule OpenChef.AccountsTest do
  use OpenChef.DataCase, async: true

  import OpenChef.AccountsFixtures

  alias OpenChef.Accounts
  alias OpenChef.Accounts.User

  describe "register_user/1" do
    test "creates a user in a new household with a hashed password" do
      {:ok, user} = Accounts.register_user(valid_user_attributes())

      assert user.household_id
      assert user.hashed_password =~ "$argon2id$"
      assert is_nil(user.password)
    end

    test "rejects a short password and a malformed email without creating a household" do
      households_before = Repo.aggregate(OpenChef.Accounts.Household, :count)

      {:error, changeset} = Accounts.register_user(%{email: "not an email", password: "short"})

      assert %{email: ["must have the @ sign and no spaces"], password: [_]} =
               errors_on(changeset)

      assert Repo.aggregate(OpenChef.Accounts.Household, :count) == households_before
    end

    test "rejects a duplicate email regardless of case" do
      user = user_fixture()

      {:error, changeset} =
        Accounts.register_user(valid_user_attributes(email: String.upcase(user.email)))

      assert "has already been taken" in errors_on(changeset).email
    end
  end

  describe "get_user_by_email_and_password/2" do
    test "returns the user only for the right password" do
      %{id: id} = user = user_fixture()

      assert %User{id: ^id} =
               Accounts.get_user_by_email_and_password(user.email, valid_user_password())

      refute Accounts.get_user_by_email_and_password(user.email, "wrong password!")
      refute Accounts.get_user_by_email_and_password("nobody@example.com", valid_user_password())
    end
  end

  describe "API tokens" do
    setup do
      user = user_fixture()
      {token, expires_at} = Accounts.create_api_token(user)
      %{user: user, token: token, expires_at: expires_at}
    end

    test "a new token finds its user and expires in 7 days", %{user: user} = ctx do
      assert Accounts.get_user_by_api_token(ctx.token).id == user.id
      assert DateTime.diff(ctx.expires_at, DateTime.utc_now(), :day) in 6..7
    end

    test "a token older than 7 days is rejected", %{token: token} do
      age_token(token, 8)
      refute Accounts.get_user_by_api_token(token)
    end

    test "garbage and missing tokens are rejected" do
      refute Accounts.get_user_by_api_token("not-base64!")
      refute Accounts.get_user_by_api_token(nil)
    end

    test "refresh replaces the token", %{user: user, token: token} do
      {:ok, {new_token, _expires_at}} = Accounts.refresh_api_token(token)

      assert Accounts.get_user_by_api_token(new_token).id == user.id
      refute Accounts.get_user_by_api_token(token)
      assert {:error, :invalid_token} = Accounts.refresh_api_token(token)
    end

    test "an expired token cannot be refreshed", %{token: token} do
      age_token(token, 8)
      assert {:error, :invalid_token} = Accounts.refresh_api_token(token)
    end

    test "delete revokes the token", %{token: token} do
      assert :ok = Accounts.delete_api_token(token)
      refute Accounts.get_user_by_api_token(token)
    end
  end
end
