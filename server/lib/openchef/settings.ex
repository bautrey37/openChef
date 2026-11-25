defmodule OpenChef.Settings do
  alias OpenChef.Repo
  alias OpenChef.Accounts.Scope
  alias OpenChef.Settings.HouseholdSettings

  def get_settings(%Scope{household_id: household_id}) do
    Repo.get_by(HouseholdSettings, household_id: household_id) ||
      %HouseholdSettings{household_id: household_id}
  end

  def update_settings(%Scope{} = scope, attrs) do
    scope
    |> get_settings()
    |> HouseholdSettings.changeset(attrs)
    |> Repo.insert_or_update()
  end
end
