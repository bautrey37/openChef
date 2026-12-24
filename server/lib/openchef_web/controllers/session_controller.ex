defmodule OpenChefWeb.SessionController do
  use OpenChefWeb, :controller

  alias OpenChef.Accounts
  alias OpenChefWeb.UserAuth

  action_fallback OpenChefWeb.FallbackController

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
end
