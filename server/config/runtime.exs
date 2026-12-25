import Config

# config/runtime.exs is executed for all environments, including
# during releases. It is executed after compilation and before the
# system starts, so it is typically used to load production configuration
# and secrets from environment variables or elsewhere. Do not define
# any compile-time configuration in here, as it won't be applied.
# The block below contains prod specific runtime configuration.

# ## Using releases
#
# If you use `mix release`, you need to explicitly enable the server
# by passing the PHX_SERVER=true when you start it:
#
#     PHX_SERVER=true bin/openchef start
#
# Alternatively, you can use `mix phx.gen.release` to generate a `bin/server`
# script that automatically sets the env var above.
if System.get_env("PHX_SERVER") do
  config :openchef, OpenChefWeb.Endpoint, server: true
end

config :openchef, OpenChefWeb.Endpoint,
  http: [port: String.to_integer(System.get_env("PORT", "4000"))]

if config_env() != :test do
  config :openchef, OpenChef.AI,
    api_key: System.get_env("ANTHROPIC_API_KEY"),
    model: System.get_env("OPENCHEF_AI_MODEL", "claude-opus-5-5")

  case System.get_env("AI_DAILY_LIMIT") do
    value when value in [nil, ""] ->
      :ok

    value ->
      case Integer.parse(value) do
        {limit, ""} when limit > 0 -> config :openchef, ai_daily_limit: limit
        _ -> raise "AI_DAILY_LIMIT must be a whole number above 0, or left out for no limit"
      end
  end
end

email_login = System.get_env("EMAIL_LOGIN") in ~w(true 1)

if config_env() != :test do
  config :openchef, email_login: email_login
end

if config_env() == :dev and email_login do
  config :openchef, trust_tailscale_identity: false
end

if config_env() == :prod do
  trust_tailscale_identity = System.get_env("TRUST_TAILSCALE_IDENTITY") in ~w(true 1)

  config :openchef, trust_tailscale_identity: trust_tailscale_identity

  case System.get_env("CLIENT_IP_HEADER") do
    value when value in [nil, ""] -> :ok
    value -> config :openchef, client_ip_header: String.downcase(value)
  end

  if email_login and trust_tailscale_identity do
    raise "EMAIL_LOGIN and TRUST_TAILSCALE_IDENTITY are both on. " <>
            "A server uses one way to sign in, so turn one of them off"
  end

  if email_login do
    required = fn name, purpose ->
      case System.get_env(name) do
        value when value in [nil, ""] -> raise "EMAIL_LOGIN needs #{name}, #{purpose}"
        value -> value
      end
    end

    required.("SECRET_KEY_BASE", "which signs the codes. Make one with: openssl rand -base64 48")

    config :openchef, mail_from: required.("MAIL_FROM", "the address codes are sent from")

    config :openchef, OpenChef.Mailer,
      adapter: Swoosh.Adapters.Resend,
      api_key: required.("RESEND_API_KEY", "which sends the codes")
  end

  connection =
    if url = System.get_env("DATABASE_URL") do
      [url: url]
    else
      [
        hostname: "db",
        username: "postgres",
        password: System.fetch_env!("POSTGRES_PASSWORD"),
        database: "openchef"
      ]
    end

  maybe_ipv6 = if System.get_env("ECTO_IPV6") in ~w(true 1), do: [:inet6], else: []

  config :openchef, OpenChef.Repo, connection

  config :openchef, OpenChef.Repo,
    pool_size: String.to_integer(System.get_env("POOL_SIZE") || "10"),
    socket_options: maybe_ipv6

  secret_key_base =
    System.get_env("SECRET_KEY_BASE") || Base.encode64(:crypto.strong_rand_bytes(64))

  host = System.get_env("PHX_HOST") || "example.com"
  {:ok, ip} = System.get_env("PHX_IP", "::") |> String.to_charlist() |> :inet.parse_address()

  loopback? = match?({127, _, _, _}, ip) or ip == {0, 0, 0, 0, 0, 0, 0, 1}

  if trust_tailscale_identity and not loopback? do
    raise "TRUST_TAILSCALE_IDENTITY needs PHX_IP on loopback, such as 127.0.0.1: " <>
            "anything else that reaches the port can log in as any user"
  end

  config :openchef, :dns_cluster_query, System.get_env("DNS_CLUSTER_QUERY")

  config :openchef, OpenChefWeb.Endpoint,
    url: [host: host, port: 443, scheme: "https"],
    http: [ip: ip],
    secret_key_base: secret_key_base

  # ## SSL Support
  #
  # To get SSL working, you will need to add the `https` key
  # to your endpoint configuration:
  #
  #     config :openchef, OpenChefWeb.Endpoint,
  #       https: [
  #         ...,
  #         port: 443,
  #         cipher_suite: :strong,
  #         keyfile: System.get_env("SOME_APP_SSL_KEY_PATH"),
  #         certfile: System.get_env("SOME_APP_SSL_CERT_PATH")
  #       ]
  #
  # The `cipher_suite` is set to `:strong` to support only the
  # latest and more secure SSL ciphers. This means old browsers
  # and clients may not be supported. You can set it to
  # `:compatible` for wider support.
  #
  # `:keyfile` and `:certfile` expect an absolute path to the key
  # and cert in disk or a relative path inside priv, for example
  # "priv/ssl/server.key". For all supported SSL configuration
  # options, see https://plug.hexdocs.pm/Plug.SSL.html#configure/1
  #
  # We also recommend setting `force_ssl` in your config/prod.exs,
  # ensuring no data is ever sent via http, always redirecting to https:
  #
  #     config :openchef, OpenChefWeb.Endpoint,
  #       force_ssl: [hsts: true]
  #
  # Check `Plug.SSL` for all available options in `force_ssl`.
end
