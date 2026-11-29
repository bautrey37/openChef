defmodule OpenChefWeb.CookController do
  use OpenChefWeb, :controller

  alias OpenChef.Cook

  action_fallback OpenChefWeb.FallbackController

  def turn(conn, params) do
    with {:ok, turn} <- Cook.take_turn(conn.assigns.current_scope, params) do
      json(conn, turn)
    end
  end
end
