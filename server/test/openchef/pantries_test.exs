defmodule OpenChef.PantriesTest do
  use OpenChef.DataCase, async: true

  import OpenChef.AccountsFixtures

  alias OpenChef.Pantries

  setup do
    %{scope: user_scope_fixture()}
  end

  test "a new household has an empty pantry", %{scope: scope} do
    assert Pantries.get_pantry(scope).text == ""
  end

  test "update saves the text and a second update overwrites it", %{scope: scope} do
    {:ok, _} = Pantries.update_pantry(scope, %{"text" => "Staples: rice"})
    {:ok, _} = Pantries.update_pantry(scope, %{"text" => "Staples: rice, oats"})

    assert Pantries.get_pantry(scope).text == "Staples: rice, oats"
  end

  test "the text can be cleared", %{scope: scope} do
    {:ok, _} = Pantries.update_pantry(scope, %{"text" => "Staples: rice"})
    {:ok, pantry} = Pantries.update_pantry(scope, %{"text" => ""})

    assert pantry.text == ""
  end

  test "an omitted text leaves the pantry unchanged", %{scope: scope} do
    {:ok, _} = Pantries.update_pantry(scope, %{"text" => "Staples: rice"})
    {:ok, pantry} = Pantries.update_pantry(scope, %{})

    assert pantry.text == "Staples: rice"
  end

  test "a null text is rejected", %{scope: scope} do
    assert {:error, changeset} = Pantries.update_pantry(scope, %{"text" => nil})
    assert errors_on(changeset).text == ["can't be blank"]
  end

  test "text over 20,000 characters is rejected", %{scope: scope} do
    assert {:error, changeset} =
             Pantries.update_pantry(scope, %{"text" => String.duplicate("a", 20_001)})

    assert [_] = errors_on(changeset).text
  end

  test "households do not see each other's pantry", %{scope: scope} do
    {:ok, _} = Pantries.update_pantry(scope, %{"text" => "Staples: rice"})

    assert Pantries.get_pantry(user_scope_fixture()).text == ""
  end
end
