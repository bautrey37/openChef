defmodule OpenChef.Settings.HouseholdSettings do
  use Ecto.Schema
  import Ecto.Changeset

  @fields [:household_size, :equipment, :units]

  schema "settings" do
    field :household_size, :integer, default: 2

    field :equipment, {:array, Ecto.Enum},
      values: [:oven, :stovetop, :microwave, :blender, :slow_cooker, :air_fryer],
      default: []

    field :units, Ecto.Enum, values: [:metric, :us], default: :metric
    field :household_id, :id

    timestamps(type: :utc_datetime)
  end

  def changeset(settings, attrs) do
    settings
    |> cast(attrs, @fields, empty_values: [])
    |> validate_required(@fields)
    |> update_change(:equipment, &uniq_present/1)
    |> validate_number(:household_size, greater_than_or_equal_to: 1, less_than_or_equal_to: 20)
    |> unique_constraint(:household_id)
  end

  defp uniq_present(items) when is_list(items), do: items |> Enum.reject(&is_nil/1) |> Enum.uniq()
  defp uniq_present(other), do: other
end
