defmodule OpenChefWeb.EmailSessionTest do
  use OpenChefWeb.ConnCase, async: false

  import ExUnit.CaptureLog
  import OpenChef.AccountsFixtures

  alias OpenChef.Accounts

  setup do
    Application.put_env(:openchef, :email_login, true)
    on_exit(fn -> Application.put_env(:openchef, :email_login, false) end)
    %{user: user_fixture()}
  end

  defp request_code(conn, email), do: post(conn, ~p"/api/session/code", email: email)
  defp guess(conn, email, code), do: post(conn, ~p"/api/session/email", email: email, code: code)

  defp emailed_code do
    assert_receive {:email, email}, 1000
    [code] = Regex.run(~r/\b\d{6}\b/, email.text_body)
    code
  end

  test "the server says it uses email, and nothing else", %{conn: conn} do
    assert conn |> get(~p"/api/session/method") |> json_response(200) == %{"method" => "email"}
  end

  test "a person signs in with the code they were sent", %{conn: conn, user: user} do
    assert conn |> request_code(" #{String.upcase(user.email)} ") |> json_response(202)

    response = conn |> guess(" #{user.email}", "#{emailed_code()} ") |> json_response(201)

    assert %{"token" => token, "expires_at" => _, "email" => email} = response
    assert email == user.email
    assert Accounts.get_user_by_api_token(token).id == user.id
  end

  test "a used, wrong or missing code gets 401", %{conn: conn, user: user} do
    assert conn |> guess(user.email, "123456") |> json_response(401)

    code = Accounts.create_login_code(user)
    assert conn |> guess(user.email, code) |> json_response(201)
    assert conn |> guess(user.email, code) |> json_response(401)
  end

  test "known and unknown addresses get the same answer", %{conn: conn, user: user} do
    known = request_code(conn, user.email)
    unknown = request_code(new_client(), "nobody#{System.unique_integer()}@example.com")

    assert known.status == 202
    assert {known.status, known.resp_body} == {unknown.status, unknown.resp_body}

    assert_receive {:email, _}, 1000
    refute_receive {:email, _}, 100
  end

  test "asking for a code creates no user", %{conn: conn} do
    email = unique_user_email()
    assert conn |> request_code(email) |> json_response(202)
    assert conn |> guess(email, "123456") |> json_response(401)
    refute Accounts.get_user_by_email(email)
  end

  test "a sixth code for one address gets 429 and no email, known or not", %{user: user} do
    for email <- [user.email, unique_user_email()] do
      for _ <- 1..5, do: assert(new_client() |> request_code(email) |> json_response(202))
      assert new_client() |> request_code(email) |> json_response(429)
    end

    for _ <- 1..5, do: assert_receive({:email, _}, 1000)
    refute_receive {:email, _}, 100
  end

  test "one client's 61st guess gets 429 while another gets in", %{conn: conn, user: user} do
    for _ <- 1..60, do: guess(conn, "nobody@example.com", "123456")

    code = Accounts.create_login_code(user)
    assert conn |> guess(user.email, code) |> json_response(429)
    assert new_client() |> guess(user.email, code) |> json_response(201)
  end

  test "a forged Tailscale header signs nobody in, even with trust left on", ctx do
    assert Application.get_env(:openchef, :trust_tailscale_identity)

    conn =
      ctx.conn
      |> put_req_header("tailscale-user-login", ctx.user.email)
      |> post(~p"/api/session/tailscale")

    assert json_response(conn, 401)
    assert OpenChef.Repo.aggregate(Accounts.UserToken, :count) == 0
  end

  test "odd input is refused without an error", %{conn: conn, user: user} do
    assert conn |> request_code("ana" <> <<0>> <> "@example.com") |> json_response(202)
    assert conn |> request_code("") |> json_response(202)
    assert conn |> guess("ana" <> <<0>> <> "@example.com", "123456") |> json_response(401)
    assert conn |> guess(user.email, "") |> json_response(401)
    assert conn |> guess(user.email, "½ and " <> <<0>>) |> json_response(401)
  end

  test "neither the address nor the code reaches the log", %{conn: conn, user: user} do
    level = Logger.level()
    Logger.configure(level: :debug)
    on_exit(fn -> Logger.configure(level: level) end)
    filtered = Phoenix.Logger.filter_values(%{"email" => user.email, "code" => "482913"})

    assert filtered == %{"email" => "[FILTERED]", "code" => "[FILTERED]"}

    log =
      capture_log(fn ->
        assert conn |> guess(user.email, "482913") |> json_response(401)
      end)

    params = log |> String.split("\n") |> Enum.filter(&(&1 =~ "Parameters:"))
    assert params != []
    refute Enum.any?(params, &(&1 =~ user.email or &1 =~ "482913"))
  end
end
