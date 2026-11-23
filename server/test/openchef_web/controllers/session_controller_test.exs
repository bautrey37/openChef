defmodule OpenChefWeb.SessionControllerTest do
  use OpenChefWeb.ConnCase, async: true

  import OpenChef.AccountsFixtures

  describe "POST /api/session" do
    test "returns a token for the right password", %{conn: conn} do
      user = user_fixture()

      conn =
        post(conn, ~p"/api/session", %{email: user.email, password: valid_user_password()})

      assert %{"token" => token, "expires_at" => _} = json_response(conn, 201)
      assert OpenChef.Accounts.get_user_by_api_token(token).id == user.id
    end

    test "returns 401 for a wrong password", %{conn: conn} do
      user = user_fixture()
      conn = post(conn, ~p"/api/session", %{email: user.email, password: "wrong password!"})

      assert json_response(conn, 401)
    end

    test "returns 400 when fields are missing", %{conn: conn} do
      assert conn |> post(~p"/api/session", %{email: "a@b.c"}) |> json_response(400)
    end
  end

  describe "authenticated session routes" do
    setup :register_and_log_in_user

    test "refresh returns a new token and retires the old one", %{conn: conn, token: token} do
      %{"token" => new_token} = conn |> post(~p"/api/session/refresh") |> json_response(200)

      assert new_token != token
      refute OpenChef.Accounts.get_user_by_api_token(token)
    end

    test "logout revokes the token", %{conn: conn, token: token} do
      assert conn |> delete(~p"/api/session") |> response(204)
      refute OpenChef.Accounts.get_user_by_api_token(token)
    end

    test "an expired token gets 401", %{conn: conn, token: token} do
      age_token(token, 8)
      assert conn |> post(~p"/api/session/refresh") |> json_response(401)
    end
  end

  test "refresh without a token gets 401", %{conn: conn} do
    assert conn |> post(~p"/api/session/refresh") |> json_response(401)
  end
end
