defmodule OpenChefWeb.PantryControllerTest do
  use OpenChefWeb.ConnCase, async: true

  import OpenChef.ClaudeStub

  @moduletag :capture_log

  test "requires a login token", %{conn: conn} do
    assert conn |> get(~p"/api/pantry") |> json_response(401)
    assert conn |> put(~p"/api/pantry", %{text: "rice"}) |> json_response(401)
    assert conn |> post(~p"/api/pantry/proposals", %{note: "eggs"}) |> json_response(401)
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

    test "proposes a new pantry text from a note without saving it", %{conn: conn} do
      text = "Staples\nrice\n\nUse up\nspinach, lemon"
      proposed = "Staples\nrice\n\nUse up\nspinach, eggs"
      stub_claude(message(%{"text" => proposed, "reply" => " Added eggs, took out the lemon. "}))

      body =
        conn
        |> post(~p"/api/pantry/proposals", %{text: text, note: "  bought eggs, used the lemon "})
        |> json_response(200)

      assert body == %{"text" => proposed, "reply" => "Added eggs, took out the lemon."}

      assert_received {:claude_request, _headers, request}
      assert request["system"] =~ "Change only what the message is about."
      assert %{"format" => %{"type" => "json_schema"}} = request["output_config"]
      [%{"role" => "user", "content" => prompt}] = request["messages"]
      assert prompt =~ "<pantry>\n#{text}\n</pantry>"
      assert prompt =~ "<message>\nbought eggs, used the lemon\n</message>"

      assert %{"text" => ""} = conn |> get(~p"/api/pantry") |> json_response(200)
    end

    test "proposes for an empty pantry", %{conn: conn} do
      stub_claude(message(%{"text" => "Staples\nrice", "reply" => "Added rice."}))

      assert %{"text" => "Staples\nrice"} =
               conn |> post(~p"/api/pantry/proposals", %{note: "rice"}) |> json_response(200)

      assert_received {:claude_request, _headers, %{"messages" => [%{"content" => prompt}]}}
      assert prompt =~ "<pantry>\n\n</pantry>"
    end

    test "returns 422 for an empty note or a pantry that is too long", %{conn: conn} do
      conn1 = post(conn, ~p"/api/pantry/proposals", %{text: "rice", note: " "})
      assert %{"errors" => %{"note" => [_]}} = json_response(conn1, 422)

      long = String.duplicate("a", 20_001)
      conn2 = post(conn, ~p"/api/pantry/proposals", %{text: long, note: "eggs"})
      assert %{"errors" => %{"text" => [_]}} = json_response(conn2, 422)
    end

    test "returns 502 when Claude refuses", %{conn: conn} do
      stub_claude(message(%{"text" => "", "reply" => ""}, "refusal"))
      conn = post(conn, ~p"/api/pantry/proposals", %{text: "rice", note: "eggs"})
      assert %{"errors" => %{"ai" => "refused"}} = json_response(conn, 502)
    end
  end
end
