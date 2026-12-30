defmodule OpenChefWeb.RouterTest do
  use OpenChefWeb.ConnCase, async: true

  @public [
    {"GET", "/api/session/method"},
    {"POST", "/api/session/code"},
    {"POST", "/api/session/email"},
    {"POST", "/api/session/tailscale"}
  ]

  test "every API route except login needs a token", %{conn: conn} do
    routes =
      for %{verb: verb, path: "/api/" <> _ = path} <- Phoenix.Router.routes(OpenChefWeb.Router),
          route = {verb |> to_string() |> String.upcase(), path},
          route not in @public,
          do: route

    assert length(routes) > 1

    for {verb, path} <- routes do
      conn = dispatch(conn, @endpoint, verb, path)
      assert conn.status == 401, "#{verb} #{path} returned #{conn.status}"
    end
  end
end
