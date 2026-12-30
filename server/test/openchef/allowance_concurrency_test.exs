defmodule OpenChef.AllowanceConcurrencyTest do
  use ExUnit.Case, async: false

  import OpenChef.AccountsFixtures

  alias Ecto.Adapters.SQL.Sandbox
  alias OpenChef.Accounts.{Household, Scope}
  alias OpenChef.AI.Allowance
  alias OpenChef.Repo

  # The database settles the race, so this needs real connections and cleans up after itself.
  setup do
    Application.put_env(:openchef, :ai_daily_limit, 3)
    user = Sandbox.unboxed_run(Repo, fn -> user_fixture() end)

    on_exit(fn ->
      Application.delete_env(:openchef, :ai_daily_limit)
      Sandbox.unboxed_run(Repo, fn -> Repo.delete!(Repo.get!(Household, user.household_id)) end)
    end)

    %{scope: Scope.for_user(user)}
  end

  test "requests sent together never go over the limit", %{scope: scope} do
    results =
      1..10
      |> Enum.map(fn _ ->
        Task.async(fn ->
          Sandbox.unboxed_run(Repo, fn -> Allowance.spend(scope, fn -> {:ok, :answered} end) end)
        end)
      end)
      |> Task.await_many()

    assert Enum.count(results, &(&1 == {:ok, :answered})) == 3
    assert Enum.count(results, &(&1 == {:error, :daily_limit})) == 7
  end
end
