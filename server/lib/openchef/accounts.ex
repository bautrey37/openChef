defmodule OpenChef.Accounts do
  import Ecto.Query, warn: false

  require Logger

  alias OpenChef.{Mailer, Repo}
  alias OpenChef.Accounts.{Household, LoginCode, LoginEmail, User, UserToken}

  # Postgres raises on a NUL byte, and anyone can send one.
  def get_user_by_email(email) when is_binary(email) do
    unless String.contains?(email, <<0>>), do: Repo.get_by(User, email: email)
  end

  # Folds case the way the citext column does, so every spelling that finds a user has one key.
  def email_key(email) when is_binary(email) do
    cleaned = email |> String.replace(<<0>>, "") |> String.trim() |> String.slice(0, 161)
    %{rows: [[key]]} = Repo.query!("SELECT lower($1::text)", [cleaned])
    key
  end

  def list_users, do: Repo.all(from u in User, order_by: [desc: u.inserted_at, desc: u.id])

  def register_user(attrs) do
    Repo.transact(fn ->
      household = Repo.insert!(%Household{})

      %User{household_id: household.id}
      |> User.registration_changeset(attrs)
      |> Repo.insert()
    end)
  end

  def end_sessions(%User{} = user) do
    {:ok, count} =
      Repo.transact(fn ->
        # The code goes first: a sign-in that is using it finishes before the sessions are deleted.
        Repo.delete_all(from c in LoginCode, where: c.user_id == ^user.id)
        {count, _} = Repo.delete_all(from t in UserToken, where: t.user_id == ^user.id)
        {:ok, count}
      end)

    count
  end

  def remove_user(%User{} = user) do
    Repo.transact(fn ->
      household =
        Repo.one!(from h in Household, where: h.id == ^user.household_id, lock: "FOR UPDATE")

      shared? =
        Repo.exists?(from u in User, where: u.household_id == ^household.id and u.id != ^user.id)

      if shared? do
        Repo.delete!(user)
        {:ok, :household_kept}
      else
        Repo.delete!(household)
        {:ok, :household_deleted}
      end
    end)
  end

  # Everything that depends on the address being known happens in the task, so that
  # neither the answer nor its timing shows whether it is.
  def send_login_code(email) when is_binary(email) do
    {:ok, _pid} =
      Task.Supervisor.start_child(OpenChef.TaskSupervisor, fn ->
        with %User{} = user <- get_user_by_email(email) do
          code = create_login_code(user)
          user |> LoginEmail.build(code) |> Mailer.deliver() |> log_failed_send()
        end
      end)

    :ok
  end

  defp log_failed_send({:ok, _}), do: :ok

  # The reason can quote the email, so only its status is logged.
  defp log_failed_send({:error, {status, _body}}) when is_integer(status),
    do: Logger.error("Sending a sign-in code failed: the mail service answered #{status}")

  defp log_failed_send({:error, _reason}),
    do: Logger.error("Sending a sign-in code failed: no answer from the mail service")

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

    {:ok, user_token} =
      Repo.transact(fn ->
        now = DateTime.utc_now(:second)

        from(u in User, where: u.id == ^user.id)
        |> update([u],
          set: [
            first_signed_in_at: coalesce(u.first_signed_in_at, ^now),
            last_signed_in_at: ^now
          ]
        )
        |> Repo.update_all([])

        {:ok, Repo.insert!(user_token)}
      end)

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
