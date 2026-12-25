# This file is responsible for configuring your application
# and its dependencies with the aid of the Config module.
#
# This configuration file is loaded before any dependency and
# is restricted to this project.

# General application configuration
import Config

config :openchef, :scopes,
  household: [
    default: true,
    module: OpenChef.Accounts.Scope,
    assign_key: :current_scope,
    access_path: [:household_id],
    schema_key: :household_id,
    schema_type: :id,
    schema_table: :households,
    test_data_fixture: OpenChef.AccountsFixtures,
    test_setup_helper: :register_and_log_in_user
  ]

config :openchef,
  namespace: OpenChef,
  ecto_repos: [OpenChef.Repo],
  generators: [timestamp_type: :utc_datetime]

# Configure the endpoint
config :openchef, OpenChefWeb.Endpoint,
  url: [host: "localhost"],
  adapter: Bandit.PhoenixAdapter,
  render_errors: [
    formats: [json: OpenChefWeb.ErrorJSON],
    layout: false
  ],
  pubsub_server: OpenChef.PubSub,
  live_view: [signing_salt: "j347pSnW"]

# Configure the mailer
#
# By default it uses the "Local" adapter which stores the emails
# locally. You can see the emails in your browser, at "/dev/mailbox".
#
# For production it's recommended to configure a different adapter
# at the `config/runtime.exs`.
config :openchef, OpenChef.Mailer, adapter: Swoosh.Adapters.Local

config :openchef, email_login: false, mail_from: "openChef <login@localhost>"

# Configure Elixir's Logger
config :logger, :default_formatter,
  format: "$time $metadata[$level] $message\n",
  metadata: [:request_id]

config :openchef, OpenChef.AI,
  model: "claude-opus-5-5",
  effort: :medium

# Use Jason for JSON parsing in Phoenix
config :phoenix, :json_library, Jason

config :phoenix, :filter_parameters, ["password", "code", "email"]

# Import environment specific config. This must remain at the bottom
# of this file so it overrides the configuration defined above.
import_config "#{config_env()}.exs"
