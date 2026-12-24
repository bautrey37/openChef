defmodule OpenChef.AccountsFixtures do
  import Ecto.Query

  alias OpenChef.Accounts
  alias OpenChef.Accounts.Scope

  def unique_user_email, do: "user#{System.unique_integer()}@example.com"

  def valid_user_attributes(attrs \\ %{}) do
    Enum.into(attrs, %{email: unique_user_email()})
  end

  def user_fixture(attrs \\ %{}) do
    {:ok, user} = attrs |> valid_user_attributes() |> Accounts.register_user()
    user
  end

  def user_scope_fixture, do: Scope.for_user(user_fixture())

  def age_token(token, days) do
    {:ok, query} = OpenChef.Accounts.UserToken.by_api_token_query(token)

    query
    |> update([t],
      set: [
        inserted_at: datetime_add(t.inserted_at, ^(-days), "day"),
        expires_at: datetime_add(t.expires_at, ^(-days), "day")
      ]
    )
    |> OpenChef.Repo.update_all([])
  end
end
