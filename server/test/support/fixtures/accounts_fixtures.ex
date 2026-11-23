defmodule OpenChef.AccountsFixtures do
  alias OpenChef.Accounts
  alias OpenChef.Accounts.Scope

  def unique_user_email, do: "user#{System.unique_integer()}@example.com"
  def valid_user_password, do: "hello world!"

  def valid_user_attributes(attrs \\ %{}) do
    Enum.into(attrs, %{email: unique_user_email(), password: valid_user_password()})
  end

  def user_fixture(attrs \\ %{}) do
    {:ok, user} = attrs |> valid_user_attributes() |> Accounts.register_user()
    user
  end

  def user_scope_fixture, do: Scope.for_user(user_fixture())

  def age_token(token, days) do
    {:ok, query} = OpenChef.Accounts.UserToken.by_api_token_query(token)
    inserted_at = DateTime.add(DateTime.utc_now(:second), -days, :day)
    OpenChef.Repo.update_all(query, set: [inserted_at: inserted_at])
  end
end
