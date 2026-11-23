defmodule OpenChef.Pantries do
  alias OpenChef.Repo
  alias OpenChef.Accounts.Scope
  alias OpenChef.Pantries.Pantry

  def get_pantry(%Scope{household_id: household_id}) do
    Repo.get_by(Pantry, household_id: household_id) || %Pantry{household_id: household_id}
  end

  def update_pantry(%Scope{} = scope, attrs) do
    scope
    |> get_pantry()
    |> Pantry.changeset(attrs)
    |> Repo.insert_or_update()
  end
end
