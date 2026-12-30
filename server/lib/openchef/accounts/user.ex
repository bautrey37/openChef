defmodule OpenChef.Accounts.User do
  use Ecto.Schema
  import Ecto.Changeset

  schema "users" do
    field :email, :string
    field :first_signed_in_at, :utc_datetime
    field :last_signed_in_at, :utc_datetime
    belongs_to :household, OpenChef.Accounts.Household

    timestamps(type: :utc_datetime)
  end

  def registration_changeset(user, attrs) do
    user
    |> cast(attrs, [:email])
    |> validate_required([:email])
    |> validate_format(:email, ~r/^[^@,;\s]+@[^@,;\s]+$/,
      message: "must have the @ sign and no spaces"
    )
    |> validate_length(:email, max: 160)
    |> unsafe_validate_unique(:email, OpenChef.Repo)
    |> unique_constraint(:email)
  end
end
