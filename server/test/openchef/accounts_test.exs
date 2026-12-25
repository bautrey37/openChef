defmodule OpenChef.AccountsTest do
  use OpenChef.DataCase, async: true

  import OpenChef.AccountsFixtures

  alias OpenChef.Accounts
  alias OpenChef.Accounts.User

  describe "register_user/1" do
    test "creates a user in a new household" do
      {:ok, user} = Accounts.register_user(valid_user_attributes())

      assert user.household_id
    end

    test "rejects a malformed email without creating a household" do
      households_before = Repo.aggregate(OpenChef.Accounts.Household, :count)

      {:error, changeset} = Accounts.register_user(%{email: "not an email"})

      assert %{email: ["must have the @ sign and no spaces"]} = errors_on(changeset)
      assert Repo.aggregate(OpenChef.Accounts.Household, :count) == households_before
    end

    test "rejects a duplicate email regardless of case" do
      user = user_fixture()

      {:error, changeset} =
        Accounts.register_user(valid_user_attributes(email: String.upcase(user.email)))

      assert "has already been taken" in errors_on(changeset).email
    end
  end

  describe "get_user_by_email/1" do
    test "finds the user regardless of case" do
      %{id: id} = user = user_fixture()

      assert %User{id: ^id} = Accounts.get_user_by_email(String.upcase(user.email))
      refute Accounts.get_user_by_email("nobody@example.com")
    end
  end

  describe "API tokens" do
    setup do
      user = user_fixture()
      {token, expires_at} = Accounts.create_api_token(user)
      %{user: user, token: token, expires_at: expires_at}
    end

    test "a new token finds its user and expires in 30 days", %{user: user} = ctx do
      assert Accounts.get_user_by_api_token(ctx.token).id == user.id
      assert DateTime.diff(ctx.expires_at, DateTime.utc_now(), :day) in 29..30
    end

    test "a token works until it expires", %{user: user, token: token} do
      age_token(token, 29)
      assert Accounts.get_user_by_api_token(token).id == user.id
    end

    test "a token older than 30 days is rejected", %{token: token} do
      age_token(token, 31)
      refute Accounts.get_user_by_api_token(token)
    end

    test "garbage and missing tokens are rejected" do
      refute Accounts.get_user_by_api_token("not-base64!")
      refute Accounts.get_user_by_api_token(nil)
    end

    test "refresh extends the same token to 30 days from now", %{user: user, token: token} do
      age_token(token, 29)
      {:ok, {refreshed_user, expires_at}} = Accounts.refresh_api_token(token)

      assert refreshed_user.id == user.id
      assert DateTime.diff(expires_at, DateTime.utc_now(), :day) in 29..30

      age_token(token, 29)
      assert Accounts.get_user_by_api_token(token).id == user.id
    end

    test "a token can be refreshed twice", %{user: user, token: token} do
      assert {:ok, _} = Accounts.refresh_api_token(token)
      assert {:ok, _} = Accounts.refresh_api_token(token)
      assert Accounts.get_user_by_api_token(token).id == user.id
    end

    test "refresh leaves the user's other tokens alone", %{user: user, token: token} do
      {other, _expires_at} = Accounts.create_api_token(user)
      age_token(other, 29)
      {:ok, _} = Accounts.refresh_api_token(token)

      age_token(other, 2)
      refute Accounts.get_user_by_api_token(other)
    end

    test "an expired token cannot be refreshed", %{token: token} do
      age_token(token, 31)
      assert {:error, :invalid_token} = Accounts.refresh_api_token(token)
    end

    test "delete revokes the token", %{token: token} do
      assert :ok = Accounts.delete_api_token(token)
      refute Accounts.get_user_by_api_token(token)
      assert {:error, :invalid_token} = Accounts.refresh_api_token(token)
    end
  end
end
