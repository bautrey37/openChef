defmodule OpenChef.SettingsTest do
  use OpenChef.DataCase, async: true

  import OpenChef.AccountsFixtures

  alias OpenChef.Settings

  setup do
    %{scope: user_scope_fixture()}
  end

  test "a new household gets the defaults", %{scope: scope} do
    settings = Settings.get_settings(scope)

    assert settings.household_size == 2
    assert settings.equipment == []
    assert settings.units == :metric
  end

  test "update saves every field", %{scope: scope} do
    {:ok, _} =
      Settings.update_settings(scope, %{
        "household_size" => 3,
        "equipment" => ["oven", "stovetop"],
        "units" => "us"
      })

    settings = Settings.get_settings(scope)
    assert settings.household_size == 3
    assert settings.equipment == [:oven, :stovetop]
    assert settings.units == :us
  end

  test "omitted fields stay unchanged", %{scope: scope} do
    {:ok, _} = Settings.update_settings(scope, %{"household_size" => 4, "equipment" => ["oven"]})
    {:ok, settings} = Settings.update_settings(scope, %{"household_size" => 5})

    assert settings.household_size == 5
    assert settings.equipment == [:oven]
  end

  test "equipment can be cleared and duplicates are removed", %{scope: scope} do
    {:ok, settings} = Settings.update_settings(scope, %{"equipment" => ["oven", "oven"]})
    assert settings.equipment == [:oven]

    {:ok, settings} = Settings.update_settings(scope, %{"equipment" => []})
    assert settings.equipment == []
  end

  test "a null field is rejected", %{scope: scope} do
    assert {:error, changeset} = Settings.update_settings(scope, %{"equipment" => nil})
    assert errors_on(changeset).equipment == ["can't be blank"]
  end

  test "unknown equipment is rejected", %{scope: scope} do
    assert {:error, changeset} = Settings.update_settings(scope, %{"equipment" => ["wok"]})
    assert [_] = errors_on(changeset).equipment
  end

  test "units are metric or US", %{scope: scope} do
    assert {:error, changeset} = Settings.update_settings(scope, %{"units" => "imperial"})
    assert [_] = errors_on(changeset).units
  end

  test "household size must be between 1 and 20", %{scope: scope} do
    assert {:error, changeset} = Settings.update_settings(scope, %{"household_size" => 0})
    assert [_] = errors_on(changeset).household_size

    assert {:error, changeset} = Settings.update_settings(scope, %{"household_size" => 21})
    assert [_] = errors_on(changeset).household_size
  end

  test "households do not see each other's settings", %{scope: scope} do
    {:ok, _} = Settings.update_settings(scope, %{"household_size" => 6})

    assert Settings.get_settings(user_scope_fixture()).household_size == 2
  end
end
