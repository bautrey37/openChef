defmodule OpenChefWeb.SessionControllerTest do
  use OpenChefWeb.ConnCase, async: true

  import OpenChef.AccountsFixtures

  describe "POST /api/session/tailscale" do
    test "returns a token for a known Tailscale login", %{conn: conn} do
      user = user_fixture()

      conn =
        conn
        |> put_req_header("tailscale-user-login", user.email)
        |> post(~p"/api/session/tailscale")

      assert %{"token" => token, "expires_at" => _, "email" => email} = json_response(conn, 201)
      assert email == user.email
      assert OpenChef.Accounts.get_user_by_api_token(token).id == user.id
    end

    test "returns 401 for an unknown login", %{conn: conn} do
      conn =
        conn
        |> put_req_header("tailscale-user-login", "stranger@github")
        |> post(~p"/api/session/tailscale")

      assert json_response(conn, 401)
    end

    test "returns 401 without the header", %{conn: conn} do
      assert conn |> post(~p"/api/session/tailscale") |> json_response(401)
    end
  end

  describe "email sign-in on a Tailscale server" do
    test "the method is tailscale", %{conn: conn} do
      assert conn |> get(~p"/api/session/method") |> json_response(200) == %{
               "method" => "tailscale"
             }
    end

    test "the email routes are not found and send nothing", %{conn: conn} do
      user = user_fixture()

      assert conn |> post(~p"/api/session/code", email: user.email) |> json_response(404)
      refute_receive {:email, _}, 50

      code = OpenChef.Accounts.create_login_code(user)
      params = %{email: user.email, code: code}
      assert conn |> post(~p"/api/session/email", params) |> json_response(404)
    end
  end

  describe "authenticated session routes" do
    setup :register_and_log_in_user

    test "refresh keeps the token, so a repeat of it works too", %{conn: conn} = ctx do
      for _ <- 1..2 do
        response = conn |> post(~p"/api/session/refresh") |> json_response(200)

        assert %{"token" => token, "email" => email, "expires_at" => _} = response
        assert token == ctx.token
        assert email == ctx.user.email
      end
    end

    test "logout revokes the token", %{conn: conn, token: token} do
      assert conn |> delete(~p"/api/session") |> response(204)
      refute OpenChef.Accounts.get_user_by_api_token(token)
    end

    test "an expired token gets 401", %{conn: conn, token: token} do
      age_token(token, 31)
      assert conn |> post(~p"/api/session/refresh") |> json_response(401)
    end
  end

  test "refresh without a token gets 401", %{conn: conn} do
    assert conn |> post(~p"/api/session/refresh") |> json_response(401)
  end
end
