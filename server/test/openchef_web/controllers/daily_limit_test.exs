defmodule OpenChefWeb.DailyLimitTest do
  use OpenChefWeb.ConnCase, async: false

  import OpenChef.ClaudeStub

  alias OpenChef.AI.Allowance
  alias OpenChef.Repo

  @moduletag :capture_log

  @turn %{"reply" => "Hi.", "ideas" => [], "recipe" => nil, "tags" => [], "suggestions" => []}
  @proposal %{"text" => "rice", "reply" => "Added rice."}

  setup :register_and_log_in_user

  setup do
    Application.put_env(:openchef, :ai_daily_limit, 2)
    on_exit(fn -> Application.delete_env(:openchef, :ai_daily_limit) end)
  end

  defp cook(conn) do
    stub_claude(message(@turn))
    post(conn, ~p"/api/cook/turns", %{message: "Hi"})
  end

  defp propose(conn) do
    stub_claude(message(@proposal))
    post(conn, ~p"/api/pantry/proposals", %{note: "rice"})
  end

  defp asked_claude? do
    receive do
      {:claude_request, _, _} -> true
    after
      0 -> false
    end
  end

  test "cook and pantry requests share the limit, and the last one is answered", %{conn: conn} do
    assert conn |> cook() |> json_response(200)
    assert conn |> propose() |> json_response(200)
    for _ <- 1..2, do: assert(asked_claude?())

    for request <- [&cook/1, &propose/1] do
      assert %{"errors" => %{"ai" => "daily_limit"}} = conn |> request.() |> json_response(429)
      refute asked_claude?()
    end
  end

  test "another household is unaffected", %{conn: conn} do
    for _ <- 1..3, do: cook(conn)
    %{conn: other} = register_and_log_in_user(%{conn: new_client()})

    assert conn |> cook() |> json_response(429)
    assert other |> cook() |> json_response(200)
  end

  test "yesterday's requests don't count", %{conn: conn, scope: scope} do
    yesterday = Date.add(Date.utc_today(), -1)
    Repo.insert!(%Allowance{household_id: scope.household_id, day: yesterday, requests: 2})

    assert conn |> cook() |> json_response(200)
  end

  test "a request the AI service couldn't answer is given back", %{conn: conn} do
    assert conn |> cook() |> json_response(200)

    for {status, expected} <- [{529, 502}, {401, 503}] do
      stub_claude({status, %{"type" => "error"}})
      assert conn |> post(~p"/api/cook/turns", %{message: "Hi"}) |> json_response(expected)
    end

    assert conn |> cook() |> json_response(200)
    assert conn |> cook() |> json_response(429)
  end

  test "an answer that can't be used still counts, because it was paid for", %{conn: conn} do
    stub_claude(message(@turn, "refusal"))
    for _ <- 1..2, do: post(conn, ~p"/api/cook/turns", %{message: "Hi"})

    assert conn |> cook() |> json_response(429)
  end

  test "a request that is refused as invalid doesn't count", %{conn: conn} do
    for _ <- 1..3, do: post(conn, ~p"/api/cook/turns", %{message: " "})
    assert Repo.aggregate(Allowance, :count) == 0
  end

  test "without a limit nothing is refused or counted", %{conn: conn} do
    Application.delete_env(:openchef, :ai_daily_limit)

    for _ <- 1..5, do: assert(conn |> cook() |> json_response(200))
    assert Repo.aggregate(Allowance, :count) == 0
  end
end
