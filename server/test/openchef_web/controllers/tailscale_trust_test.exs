defmodule OpenChefWeb.TailscaleTrustTest do
  use OpenChefWeb.ConnCase, async: false

  import OpenChef.AccountsFixtures

  setup do
    Application.put_env(:openchef, :trust_tailscale_identity, false)
    on_exit(fn -> Application.put_env(:openchef, :trust_tailscale_identity, true) end)
  end

  test "ignores the Tailscale header unless the server trusts it", %{conn: conn} do
    user = user_fixture()

    conn =
      conn
      |> put_req_header("tailscale-user-login", user.email)
      |> post(~p"/api/session/tailscale")

    assert json_response(conn, 401)
  end
end
