defmodule OpenChefWeb.SessionController do
  use OpenChefWeb, :controller

  alias OpenChef.Accounts
  alias OpenChefWeb.UserAuth

  action_fallback OpenChefWeb.FallbackController

  def create(conn, %{"email" => email, "password" => password})
      when is_binary(email) and is_binary(password) do
    case Accounts.get_user_by_email_and_password(email, password) do
      %Accounts.User{} = user ->
        {token, expires_at} = Accounts.create_api_token(user)

        conn
        |> put_status(:created)
        |> render(:token, token: token, expires_at: expires_at)

      nil ->
        {:error, :unauthorized}
    end
  end

  def create(_conn, _params), do: {:error, :bad_request}

  def refresh(conn, _params) do
    with {:ok, {token, expires_at}} <- Accounts.refresh_api_token(UserAuth.bearer_token(conn)) do
      render(conn, :token, token: token, expires_at: expires_at)
    end
  end

  def delete(conn, _params) do
    Accounts.delete_api_token(UserAuth.bearer_token(conn))
    send_resp(conn, :no_content, "")
  end
end
