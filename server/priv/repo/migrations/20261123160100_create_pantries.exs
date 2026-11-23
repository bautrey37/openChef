defmodule OpenChef.Repo.Migrations.CreatePantries do
  use Ecto.Migration

  def change do
    create table(:pantries) do
      add :household_id, references(:households, on_delete: :delete_all), null: false
      add :text, :text, null: false, default: ""

      timestamps(type: :utc_datetime)
    end

    create unique_index(:pantries, [:household_id])
  end
end
