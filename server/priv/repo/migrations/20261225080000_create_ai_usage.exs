defmodule OpenChef.Repo.Migrations.CreateAiUsage do
  use Ecto.Migration

  def change do
    create table(:ai_usage, primary_key: false) do
      add :household_id, references(:households, on_delete: :delete_all), primary_key: true
      add :day, :date, primary_key: true
      add :requests, :integer, null: false
    end
  end
end
