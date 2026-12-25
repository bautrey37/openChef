defmodule OpenChefWeb.UserAuth do
  import Plug.Conn

  alias OpenChef.Accounts
  alias OpenChef.Accounts.Scope

  def fetch_api_user(conn, _opts) do
    user = conn |> bearer_token() |> Accounts.get_user_by_api_token()
    assign(conn, :current_scope, Scope.for_user(user))
  end

  def require_authenticated(conn, _opts) do
    if conn.assigns.current_scope do
      conn
    else
      conn
      |> put_status(:unauthorized)
      |> Phoenix.Controller.put_view(json: OpenChefWeb.ErrorJSON)
      |> Phoenix.Controller.render(:"401")
      |> halt()
    end
  end

  def sign_in_method do
    if Application.get_env(:openchef, :email_login, false), do: :email, else: :tailscale
  end

  def tailscale_login(conn) do
    with :tailscale <- sign_in_method(),
         true <- Application.get_env(:openchef, :trust_tailscale_identity, false),
         [login] <- get_req_header(conn, "tailscale-user-login") do
      login
    else
      _ -> nil
    end
  end

  def bearer_token(conn) do
    case get_req_header(conn, "authorization") do
      ["Bearer " <> token] -> token
      _ -> nil
    end
  end
end
