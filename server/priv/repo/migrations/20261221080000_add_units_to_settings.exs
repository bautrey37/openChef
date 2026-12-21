defmodule OpenChef.Repo.Migrations.AddUnitsToSettings do
  use Ecto.Migration

  def change do
    alter table(:settings) do
      add :units, :string, null: false, default: "metric"
    end
  end
end
