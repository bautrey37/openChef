defmodule OpenChef.Repo.Migrations.CreateLoginCodes do
  use Ecto.Migration

  def change do
    create table(:login_codes, primary_key: false) do
      add :user_id, references(:users, on_delete: :delete_all), primary_key: true
      add :code_hash, :binary, null: false
      add :wrong_tries, :integer, null: false, default: 0
      add :expires_at, :utc_datetime, null: false
    end
  end
end
