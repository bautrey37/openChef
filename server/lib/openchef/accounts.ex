defmodule OpenChef.Accounts do
  import Ecto.Query, warn: false

  alias OpenChef.Repo
  alias OpenChef.Accounts.{Household, User, UserToken}

  def get_user_by_email(email) when is_binary(email), do: Repo.get_by(User, email: email)

  def register_user(attrs) do
    Repo.transact(fn ->
      household = Repo.insert!(%Household{})

      %User{household_id: household.id}
      |> User.registration_changeset(attrs)
      |> Repo.insert()
    end)
  end

  def create_api_token(%User{} = user) do
    {token, user_token} = UserToken.build_api_token(user)
    user_token = Repo.insert!(user_token)
    {token, user_token.expires_at}
  end

  def get_user_by_api_token(token) do
    with {:ok, query} <- UserToken.verify_api_token_query(token),
         {user, _user_token} <- Repo.one(query) do
      user
    else
      _ -> nil
    end
  end

  def refresh_api_token(token) do
    with {:ok, query} <- UserToken.verify_api_token_query(token),
         {1, [{user, user_token}]} <-
           Repo.update_all(query, set: [expires_at: UserToken.new_expiry()]) do
      {:ok, {user, user_token.expires_at}}
    else
      _ -> {:error, :invalid_token}
    end
  end

  def delete_api_token(token) do
    with {:ok, query} <- UserToken.by_api_token_query(token) do
      Repo.delete_all(query)
    end

    :ok
  end
end
