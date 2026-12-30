defmodule OpenChef.LoginCodeConcurrencyTest do
  use ExUnit.Case, async: false

  import OpenChef.AccountsFixtures

  alias Ecto.Adapters.SQL.Sandbox
  alias OpenChef.{Accounts, Repo}
  alias OpenChef.Accounts.LoginCode

  # Locks only show between real connections, so these tests commit and clean up after themselves.
  setup do
    Sandbox.unboxed_run(Repo, fn ->
      user = user_fixture()
      code = Accounts.create_login_code(user)

      on_exit(fn ->
        Sandbox.unboxed_run(Repo, fn ->
          Repo.delete!(Repo.get!(Accounts.Household, user.household_id))
        end)
      end)

      %{user: user, code: code}
    end)
  end

  defp at_once(count, fun) do
    1..count
    |> Enum.map(fn _ -> Task.async(fn -> Sandbox.unboxed_run(Repo, fun) end) end)
    |> Task.await_many()
  end

  test "one code used many times at once creates one session", %{user: user, code: code} do
    results = at_once(8, fn -> Accounts.log_in_with_code(user.email, code) end)

    assert Enum.count(results, &match?({:ok, _}, &1)) == 1
    assert Enum.count(results, &(&1 == {:error, :invalid_code})) == 7
  end

  test "wrong tries made at once are all counted, up to the limit", %{user: user, code: code} do
    wrong = if code == "000000", do: "111111", else: "000000"
    at_once(8, fn -> Accounts.log_in_with_code(user.email, wrong) end)

    Sandbox.unboxed_run(Repo, fn ->
      assert Repo.get_by!(LoginCode, user_id: user.id).wrong_tries == 5
      assert {:error, :invalid_code} = Accounts.log_in_with_code(user.email, code)
    end)
  end
end
