defmodule OpenChefWeb.PantryControllerTest do
  use OpenChefWeb.ConnCase, async: true

  test "requires a login token", %{conn: conn} do
    assert conn |> get(~p"/api/pantry") |> json_response(401)
    assert conn |> put(~p"/api/pantry", %{text: "rice"}) |> json_response(401)
  end

  describe "with a login token" do
    setup :register_and_log_in_user

    test "saves the pantry text and reads it back", %{conn: conn} do
      assert %{"text" => ""} = conn |> get(~p"/api/pantry") |> json_response(200)

      text = "Staples: rice, oats\nUse up: spinach\nSwaps: honey for sugar, not in baking"

      assert %{"text" => ^text} =
               conn |> put(~p"/api/pantry", %{text: text}) |> json_response(200)

      assert %{"text" => ^text, "updated_at" => _} =
               conn |> get(~p"/api/pantry") |> json_response(200)
    end

    test "returns 422 for text that is too long", %{conn: conn} do
      conn = put(conn, ~p"/api/pantry", %{text: String.duplicate("a", 20_001)})
      assert %{"errors" => %{"text" => [_]}} = json_response(conn, 422)
    end
  end
end
