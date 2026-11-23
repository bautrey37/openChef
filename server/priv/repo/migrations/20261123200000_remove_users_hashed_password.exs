defmodule OpenChef.Repo.Migrations.RemoveUsersHashedPassword do
  use Ecto.Migration

  def change do
    alter table(:users) do
      remove :hashed_password, :string
    end
  end
end
