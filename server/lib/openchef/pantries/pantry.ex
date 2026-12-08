defmodule OpenChef.Pantries.Pantry do
  use Ecto.Schema
  import Ecto.Changeset

  # The whole text goes into every recipe prompt, so its size caps prompt cost.
  @max_length 20_000

  schema "pantries" do
    field :text, :string, default: ""
    field :household_id, :id

    timestamps(type: :utc_datetime)
  end

  def max_length, do: @max_length

  def changeset(pantry, attrs) do
    pantry
    |> cast(attrs, [:text], empty_values: [])
    |> validate_required([:text])
    |> validate_length(:text, max: @max_length)
    |> unique_constraint(:household_id)
  end
end
