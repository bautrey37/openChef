defmodule OpenChefWeb.SettingsControllerTest do
  use OpenChefWeb.ConnCase, async: true

  test "requires a login token", %{conn: conn} do
    assert conn |> get(~p"/api/settings") |> json_response(401)
    assert conn |> put(~p"/api/settings", %{household_size: 3}) |> json_response(401)
  end

  describe "with a login token" do
    setup :register_and_log_in_user

    test "returns the defaults, saves a change and reads it back", %{conn: conn} do
      assert %{"household_size" => 2, "equipment" => [], "units" => "metric", "updated_at" => nil} =
               conn |> get(~p"/api/settings") |> json_response(200)

      assert %{"household_size" => 2, "equipment" => ["oven"], "units" => "metric"} =
               conn |> put(~p"/api/settings", %{equipment: ["oven"]}) |> json_response(200)

      assert %{"units" => "us"} =
               conn |> put(~p"/api/settings", %{units: "us"}) |> json_response(200)

      assert %{"equipment" => ["oven"], "units" => "us", "updated_at" => updated_at} =
               conn |> get(~p"/api/settings") |> json_response(200)

      assert is_binary(updated_at)
    end

    test "returns 422 with the field that failed", %{conn: conn} do
      conn = put(conn, ~p"/api/settings", %{household_size: 0})
      assert %{"errors" => %{"household_size" => [_]}} = json_response(conn, 422)
    end
  end
end
