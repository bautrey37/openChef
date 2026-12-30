defmodule OpenChef.Repo.Migrations.AddExpiresAtToUsersTokens do
  use Ecto.Migration

  def change do
    alter table(:users_tokens) do
      add :expires_at, :utc_datetime,
        null: false,
        default: fragment("(now() AT TIME ZONE 'utc') + interval '7 days'")
    end

    execute "UPDATE users_tokens SET expires_at = inserted_at + interval '7 days'", ""
  end
end
