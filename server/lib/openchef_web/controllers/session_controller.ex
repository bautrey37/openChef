defmodule OpenChefWeb.SessionController do
  use OpenChefWeb, :controller

  alias OpenChef.Accounts
  alias OpenChefWeb.{SignInLimits, UserAuth}

  action_fallback OpenChefWeb.FallbackController

  def method(conn, _params), do: json(conn, %{method: UserAuth.sign_in_method()})

  def request_code(conn, %{"email" => email}) when is_binary(email) do
    email = String.trim(email)

    with :ok <- require_email_method(),
         :ok <- SignInLimits.check_code_request(conn, email) do
      Accounts.send_login_code(email)

      conn
      |> put_status(:accepted)
      |> json(%{})
    end
  end

  def create_with_code(conn, %{"email" => email, "code" => code})
      when is_binary(email) and is_binary(code) do
    with :ok <- require_email_method(),
         :ok <- SignInLimits.check_client(conn),
         {:ok, {user, token, expires_at}} <-
           Accounts.log_in_with_code(String.trim(email), String.trim(code)) do
      conn
      |> put_status(:created)
      |> render(:token, token: token, expires_at: expires_at, email: user.email)
    end
  end

  def create(conn, _params) do
    with login when is_binary(login) <- UserAuth.tailscale_login(conn),
         %Accounts.User{} = user <- Accounts.get_user_by_email(login) do
      {token, expires_at} = Accounts.create_api_token(user)

      conn
      |> put_status(:created)
      |> render(:token, token: token, expires_at: expires_at, email: user.email)
    else
      _ -> {:error, :unauthorized}
    end
  end

  def refresh(conn, _params) do
    token = UserAuth.bearer_token(conn)

    with {:ok, {user, expires_at}} <- Accounts.refresh_api_token(token) do
      render(conn, :token, token: token, expires_at: expires_at, email: user.email)
    end
  end

  def delete(conn, _params) do
    Accounts.delete_api_token(UserAuth.bearer_token(conn))
    send_resp(conn, :no_content, "")
  end

  defp require_email_method do
    if UserAuth.sign_in_method() == :email, do: :ok, else: {:error, :not_found}
  end
end
