defmodule OpenChefWeb.SettingsController do
  use OpenChefWeb, :controller

  alias OpenChef.Settings

  action_fallback OpenChefWeb.FallbackController

  def show(conn, _params) do
    render(conn, :show, settings: Settings.get_settings(conn.assigns.current_scope))
  end

  def update(conn, params) do
    with {:ok, settings} <- Settings.update_settings(conn.assigns.current_scope, params) do
      render(conn, :show, settings: settings)
    end
  end
end
