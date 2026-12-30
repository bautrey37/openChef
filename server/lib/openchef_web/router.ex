defmodule OpenChefWeb.Router do
  use OpenChefWeb, :router

  import OpenChefWeb.UserAuth, only: [fetch_api_user: 2, require_authenticated: 2]

  pipeline :api do
    plug :accepts, ["json"]
    plug :fetch_api_user
  end

  pipeline :require_auth do
    plug :require_authenticated
  end

  pipeline :web_app do
    plug :put_secure_browser_headers
  end

  scope "/", OpenChefWeb do
    pipe_through :web_app

    get "/", WebAppController, :index
  end

  scope "/api", OpenChefWeb do
    pipe_through :api

    get "/session/method", SessionController, :method
    post "/session/code", SessionController, :request_code
    post "/session/email", SessionController, :create_with_code
    post "/session/tailscale", SessionController, :create
  end

  scope "/api", OpenChefWeb do
    pipe_through [:api, :require_auth]

    post "/session/refresh", SessionController, :refresh
    delete "/session", SessionController, :delete
    get "/pantry", PantryController, :show
    put "/pantry", PantryController, :update
    post "/pantry/proposals", PantryController, :propose
    get "/settings", SettingsController, :show
    put "/settings", SettingsController, :update
    post "/cook/turns", CookController, :turn
  end

  # Enable LiveDashboard and Swoosh mailbox preview in development
  if Application.compile_env(:openchef, :dev_routes) do
    # If you want to use the LiveDashboard in production, you should put
    # it behind authentication and allow only admins to access it.
    # If your application does not have an admins-only section yet,
    # you can use Plug.BasicAuth to set up some basic authentication
    # as long as you are also using SSL (which you should anyway).
    import Phoenix.LiveDashboard.Router

    scope "/dev" do
      pipe_through [:fetch_session, :protect_from_forgery]

      live_dashboard "/dashboard", metrics: OpenChefWeb.Telemetry
      forward "/mailbox", Plug.Swoosh.MailboxPreview
    end
  end
end
