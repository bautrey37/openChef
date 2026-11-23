defmodule OpenChefWeb.PantryController do
  use OpenChefWeb, :controller

  alias OpenChef.Pantries

  action_fallback OpenChefWeb.FallbackController

  def show(conn, _params) do
    render(conn, :show, pantry: Pantries.get_pantry(conn.assigns.current_scope))
  end

  def update(conn, params) do
    with {:ok, pantry} <- Pantries.update_pantry(conn.assigns.current_scope, params) do
      render(conn, :show, pantry: pantry)
    end
  end
end
