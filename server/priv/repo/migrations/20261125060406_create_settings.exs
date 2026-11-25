defmodule OpenChef.Repo.Migrations.CreateSettings do
  use Ecto.Migration

  def change do
    create table(:settings) do
      add :household_id, references(:households, on_delete: :delete_all), null: false
      add :household_size, :integer, null: false, default: 2
      add :equipment, {:array, :string}, null: false, default: []

      timestamps(type: :utc_datetime)
    end

    create unique_index(:settings, [:household_id])
  end
end
