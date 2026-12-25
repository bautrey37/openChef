defmodule OpenChef.RuntimeConfigTest do
  use ExUnit.Case, async: false

  @hosted %{
    "EMAIL_LOGIN" => "true",
    "RESEND_API_KEY" => "re_test",
    "MAIL_FROM" => "openChef <login@example.com>",
    "SECRET_KEY_BASE" => String.duplicate("s", 64)
  }
  @managed [
    "TRUST_TAILSCALE_IDENTITY",
    "PHX_IP",
    "POSTGRES_PASSWORD",
    "CLIENT_IP_HEADER",
    "AI_DAILY_LIMIT" | Map.keys(@hosted)
  ]

  setup do
    before = Map.new(@managed, &{&1, System.get_env(&1)})
    on_exit(fn -> System.put_env(before) end)
  end

  defp read(vars, env \\ :prod) do
    @managed
    |> Map.new(&{&1, nil})
    |> Map.merge(%{"POSTGRES_PASSWORD" => "postgres"})
    |> Map.merge(vars)
    |> System.put_env()

    "config/runtime.exs" |> Config.Reader.read!(env: env) |> Keyword.fetch!(:openchef)
  end

  test "email sign-in sends through Resend and leaves Tailscale off" do
    config = read(@hosted)

    assert config[:email_login]
    refute config[:trust_tailscale_identity]
    assert config[:mail_from] == "openChef <login@example.com>"
    assert config[OpenChef.Mailer][:adapter] == Swoosh.Adapters.Resend
    assert config[OpenChef.Mailer][:api_key] == "re_test"
  end

  test "a Tailscale server needs none of the email settings" do
    config = read(%{"TRUST_TAILSCALE_IDENTITY" => "true", "PHX_IP" => "127.0.0.1"})

    assert config[:trust_tailscale_identity]
    refute config[:email_login]
  end

  test "both methods on stops the server and names both settings" do
    vars = Map.merge(@hosted, %{"TRUST_TAILSCALE_IDENTITY" => "true", "PHX_IP" => "127.0.0.1"})

    error = assert_raise RuntimeError, fn -> read(vars) end
    assert error.message =~ "EMAIL_LOGIN"
    assert error.message =~ "TRUST_TAILSCALE_IDENTITY"
  end

  for name <- ["RESEND_API_KEY", "MAIL_FROM", "SECRET_KEY_BASE"], value <- [nil, ""] do
    test "email sign-in with #{name} set to #{inspect(value)} stops the server" do
      vars = Map.put(@hosted, unquote(name), unquote(value))
      assert_raise RuntimeError, ~r/#{unquote(name)}/, fn -> read(vars) end
    end
  end

  test "the client address header is optional and matches request headers" do
    assert read(Map.put(@hosted, "CLIENT_IP_HEADER", "CF-Connecting-IP"))[:client_ip_header] ==
             "cf-connecting-ip"

    refute read(Map.put(@hosted, "CLIENT_IP_HEADER", ""))[:client_ip_header]
  end

  test "the daily AI limit is a whole number, or off" do
    assert read(Map.put(@hosted, "AI_DAILY_LIMIT", "30"))[:ai_daily_limit] == 30
    refute read(Map.put(@hosted, "AI_DAILY_LIMIT", ""))[:ai_daily_limit]
    refute read(@hosted)[:ai_daily_limit]

    for value <- ["0", "-1", "30 a day", "lots"] do
      vars = Map.put(@hosted, "AI_DAILY_LIMIT", value)
      assert_raise RuntimeError, ~r/AI_DAILY_LIMIT/, fn -> read(vars) end
    end
  end

  test "turning on email sign-in in dev turns Tailscale off" do
    config = read(%{"EMAIL_LOGIN" => "true"}, :dev)

    assert config[:email_login]
    assert config[:trust_tailscale_identity] == false
  end
end
