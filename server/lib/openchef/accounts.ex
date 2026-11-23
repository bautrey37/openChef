defmodule OpenChef.Accounts do
  import Ecto.Query, warn: false

  alias OpenChef.Repo
  alias OpenChef.Accounts.{Household, User, UserToken}

  def get_user_by_email_and_password(email, password)
      when is_binary(email) and is_binary(password) do
    user = Repo.get_by(User, email: email)
    if User.valid_password?(user, password), do: user
  end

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
    {token, UserToken.expires_at(user_token)}
  end

  def get_user_by_api_token(token) do
    with {:ok, query} <- UserToken.verify_api_token_query(token),
         {user, _user_token} <- Repo.one(query) do
      user
    else
      _ -> nil
    end
  end

  # Deleting by id and checking the count makes two concurrent refreshes
  # of one token yield a single new token.
  def refresh_api_token(token) do
    Repo.transact(fn ->
      with {:ok, query} <- UserToken.verify_api_token_query(token),
           {user, user_token} <- Repo.one(query),
           {1, _} <- Repo.delete_all(from(t in UserToken, where: t.id == ^user_token.id)) do
        {:ok, create_api_token(user)}
      else
        _ -> {:error, :invalid_token}
      end
    end)
  end

  def delete_api_token(token) do
    with {:ok, query} <- UserToken.by_api_token_query(token) do
      Repo.delete_all(query)
    end

    :ok
  end
end
