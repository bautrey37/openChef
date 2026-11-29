defmodule OpenChef.Cook.Schema do
  @moduledoc """
  JSON Schema for one chat turn: Claude's reply plus an optional full recipe.
  """

  @string %{type: "string"}

  defp object(properties) do
    %{
      type: "object",
      additionalProperties: false,
      required: properties |> Map.keys() |> Enum.map(&Atom.to_string/1) |> Enum.sort(),
      properties: properties
    }
  end

  defp array(items), do: %{type: "array", items: items}
  defp nullable(schema), do: %{anyOf: [schema, %{type: "null"}]}

  defp amount, do: object(%{quantity: nullable(%{type: "number"}), unit: @string})

  defp ingredient, do: object(%{key: @string, name: @string, metric: amount(), us: amount()})

  def recipe do
    object(%{
      title: @string,
      description: @string,
      servings: %{type: "integer"},
      total_minutes: %{type: "integer"},
      uses_up: array(@string),
      groups: array(object(%{key: @string, name: @string, items: array(ingredient())})),
      steps:
        array(
          object(%{
            key: @string,
            title: @string,
            text: @string,
            uses: array(@string),
            timer_minutes: nullable(%{type: "integer"})
          })
        ),
      notes: array(object(%{key: @string, label: @string, text: @string}))
    })
  end

  def turn do
    object(%{
      reply: @string,
      ideas: array(object(%{title: @string, summary: @string, minutes: %{type: "integer"}})),
      recipe: nullable(recipe()),
      tags: array(object(%{key: @string, text: @string})),
      suggestions: array(@string)
    })
  end
end
