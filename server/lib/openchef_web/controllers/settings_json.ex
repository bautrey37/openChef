defmodule OpenChefWeb.SettingsJSON do
  def show(%{settings: settings}) do
    %{
      household_size: settings.household_size,
      equipment: settings.equipment,
      units: settings.units,
      updated_at: settings.updated_at
    }
  end
end
