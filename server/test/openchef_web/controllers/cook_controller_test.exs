defmodule OpenChefWeb.CookControllerTest do
  use OpenChefWeb.ConnCase, async: true

  @moduletag :capture_log

  @turn %{
    "reply" => "Three ideas, sweet potatoes first.",
    "ideas" => [
      %{
        "title" => "Sweet potato casserole",
        "summary" => "Spiced, with a crumble",
        "minutes" => 120
      },
      %{"title" => "Maple roasted sweet potatoes", "summary" => "Wedges", "minutes" => 45},
      %{"title" => "Brown butter mash", "summary" => "With sage", "minutes" => 40},
      %{"title" => "A fourth idea", "summary" => "Too many", "minutes" => 30}
    ],
    "recipe" => nil,
    "tags" => [],
    "suggestions" => ["Nut-free", " "]
  }

  defp recipe(overrides \\ %{}) do
    Map.merge(
      %{
        "title" => "Sweet potato casserole",
        "description" => "Creamy base, crunchy top.",
        "servings" => 10,
        "total_minutes" => 120,
        "uses_up" => ["sweet potatoes"],
        "groups" => [
          %{
            "key" => "filling",
            "name" => "For the filling",
            "items" => [
              %{
                "key" => "potato",
                "name" => "sweet potatoes",
                "metric" => %{"quantity" => 5, "unit" => "medium"},
                "us" => %{"quantity" => 5, "unit" => "medium"}
              }
            ]
          },
          %{
            "key" => "topping",
            "name" => "For the topping",
            "items" => [
              %{
                "key" => "potato",
                "name" => "rolled oats",
                "metric" => %{"quantity" => -70, "unit" => "g"},
                "us" => %{"quantity" => 0.75, "unit" => "cup"}
              }
            ]
          }
        ],
        "steps" => [
          %{
            "key" => "roast",
            "title" => "Roast",
            "text" => "Roast until soft.",
            "uses" => ["potato", "gone", "potato"],
            "timer_minutes" => 50
          },
          %{
            "key" => "roast",
            "title" => "Mash",
            "text" => "Mash them.",
            "uses" => [],
            "timer_minutes" => 0
          }
        ],
        "notes" => []
      },
      overrides
    )
  end

  defp stub_claude(response) do
    test = self()

    Req.Test.stub(OpenChef.AI, fn conn ->
      {:ok, body, conn} = Plug.Conn.read_body(conn)
      send(test, {:claude_request, conn.req_headers, Jason.decode!(body)})

      case response do
        {status, body} -> conn |> Plug.Conn.put_status(status) |> Req.Test.json(body)
        body -> Req.Test.json(conn, body)
      end
    end)
  end

  defp message(turn, stop_reason \\ "end_turn") do
    %{
      "stop_reason" => stop_reason,
      "content" => [
        %{"type" => "thinking", "thinking" => ""},
        %{"type" => "text", "text" => Jason.encode!(turn)}
      ]
    }
  end

  test "requires a login token", %{conn: conn} do
    assert conn |> post(~p"/api/cook/turns", %{message: "Hi"}) |> json_response(401)
  end

  describe "with a login token" do
    setup :register_and_log_in_user

    setup %{scope: scope} do
      {:ok, _} = OpenChef.Pantries.update_pantry(scope, %{text: "Use up\nsweet potatoes"})

      {:ok, _} =
        OpenChef.Settings.update_settings(scope, %{
          household_size: 4,
          equipment: ["oven", "slow_cooker"]
        })

      :ok
    end

    test "asks Claude for structured output with the pantry and household", %{conn: conn} do
      stub_claude(message(@turn))

      body =
        conn
        |> post(~p"/api/cook/turns", %{message: "  A Thanksgiving side  "})
        |> json_response(200)

      assert body["reply"] == "Three ideas, sweet potatoes first."
      assert length(body["ideas"]) == 3
      assert body["recipe"] == nil
      assert body["suggestions"] == ["Nut-free"]

      assert_received {:claude_request, headers, request}
      assert {"x-api-key", "test-key"} in headers
      assert {"anthropic-version", "2026-10-21"} in headers
      assert {"anthropic-beta", "server-side-fallback-2026-07-01"} in headers
      assert request["model"] == "claude-opus-5-5"
      assert request["fallbacks"] == "default"

      assert %{"effort" => "medium", "format" => %{"type" => "json_schema"}} =
               request["output_config"]

      [%{"role" => "user", "content" => prompt}] = request["messages"]
      assert prompt =~ "sweet potatoes"
      assert prompt =~ "Cooking for 4 people. Equipment: oven, slow cooker."
      assert prompt =~ "None yet."
      assert prompt =~ "<message>\nA Thanksgiving side\n</message>"
    end

    test "sends the current recipe and the conversation", %{conn: conn} do
      stub_claude(message(%{@turn | "ideas" => []}))

      conn
      |> post(~p"/api/cook/turns", %{
        message: "No pecans",
        recipe: recipe(),
        history: [%{role: "user", text: "A side"}, %{role: "assistant", text: "Three ideas."}]
      })
      |> json_response(200)

      assert_received {:claude_request, _headers, %{"messages" => [%{"content" => prompt}]}}
      assert prompt =~ ~s("title":"Sweet potato casserole")
      assert prompt =~ "Cook: A side\nOpenChef: Three ideas."
    end

    test "fixes keys, timers and amounts the schema cannot limit", %{conn: conn} do
      stub_claude(message(%{@turn | "ideas" => [], "recipe" => recipe(%{"servings" => 0})}))

      %{"recipe" => recipe} =
        conn |> post(~p"/api/cook/turns", %{message: "The casserole"}) |> json_response(200)

      assert recipe["servings"] == 1
      assert ["potato", "item-2"] = for(g <- recipe["groups"], i <- g["items"], do: i["key"])
      assert ["roast", "step-2"] = Enum.map(recipe["steps"], & &1["key"])
      assert [50, nil] = Enum.map(recipe["steps"], & &1["timer_minutes"])
      assert [["potato"], []] = Enum.map(recipe["steps"], & &1["uses"])
      [_, %{"items" => [oats]}] = recipe["groups"]
      assert oats["metric"]["quantity"] == nil
    end

    test "returns 422 for an empty message", %{conn: conn} do
      conn = post(conn, ~p"/api/cook/turns", %{message: "   "})
      assert %{"errors" => %{"message" => [_]}} = json_response(conn, 422)
    end

    test "returns 502 when Claude refuses", %{conn: conn} do
      stub_claude(message(@turn, "refusal"))
      conn = post(conn, ~p"/api/cook/turns", %{message: "Hi"})
      assert %{"errors" => %{"ai" => "refused"}} = json_response(conn, 502)
    end

    test "returns 502 when Claude runs out of tokens", %{conn: conn} do
      stub_claude(message(@turn, "max_tokens"))
      conn = post(conn, ~p"/api/cook/turns", %{message: "Hi"})
      assert %{"errors" => %{"ai" => "incomplete"}} = json_response(conn, 502)
    end

    test "returns 502 when Claude is overloaded, without retrying", %{conn: conn} do
      stub_claude({529, %{"type" => "error"}})
      conn = post(conn, ~p"/api/cook/turns", %{message: "Hi"})
      assert %{"errors" => %{"ai" => "unavailable"}} = json_response(conn, 502)
      assert_received {:claude_request, _headers, _request}
      refute_received {:claude_request, _headers, _request}
    end

    test "returns 503 when Claude rejects the API key", %{conn: conn} do
      stub_claude({401, %{"type" => "error"}})
      conn = post(conn, ~p"/api/cook/turns", %{message: "Hi"})
      assert %{"errors" => %{"ai" => "not_configured"}} = json_response(conn, 503)
    end
  end
end
