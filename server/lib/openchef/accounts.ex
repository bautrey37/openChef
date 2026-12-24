defmodule OpenChef.Accounts do
  import Ecto.Query, warn: false

  alias OpenChef.Repo
  alias OpenChef.Accounts.{Household, LoginCode, User, UserToken}

  def get_user_by_email(email) when is_binary(email), do: Repo.get_by(User, email: email)

  def register_user(attrs) do
    Repo.transact(fn ->
      household = Repo.insert!(%Household{})

      %User{household_id: household.id}
      |> User.registration_changeset(attrs)
      |> Repo.insert()
    end)
  end

  def create_login_code(%User{} = user) do
    {code, login_code} = LoginCode.build(user)
    Repo.insert!(login_code, on_conflict: :replace_all, conflict_target: :user_id)
    code
  end

  # A wrong try returns {:ok, _} so that Repo.transact commits its count.
  def log_in_with_code(email, code) when is_binary(email) and is_binary(code) do
    {:ok, result} =
      Repo.transact(fn ->
        with %User{} = user <- get_user_by_email(email),
             %LoginCode{} = login_code <- Repo.one(LoginCode.usable_query(user)) do
          if LoginCode.matches?(login_code, code) do
            Repo.delete!(login_code)
            {token, expires_at} = create_api_token(user)
            {:ok, {:ok, {user, token, expires_at}}}
          else
            Repo.update!(LoginCode.wrong_try_changeset(login_code))
            {:ok, {:error, :invalid_code}}
          end
        else
          nil -> {:ok, {:error, :invalid_code}}
        end
      end)

    result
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
