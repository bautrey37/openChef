defmodule OpenChef.Cook do
  @moduledoc """
  One chat turn on the Cook tab: the cook's message in, Claude's reply and an optional recipe out.
  """

  import Ecto.Changeset

  alias OpenChef.Accounts.Scope
  alias OpenChef.AI
  alias OpenChef.Cook.Schema
  alias OpenChef.Pantries
  alias OpenChef.Settings

  @max_message 2_000
  @max_history 40
  @max_recipe_bytes 40_000

  @system """
  You are the cooking assistant in openChef, a household kitchen app. The cook chats with you beside a recipe card, and any message may change the recipe: there is no separate command to update it.

  Answer every turn with:
  - reply: one to three short sentences in plain text. When the recipe changed, say what changed.
  - ideas: three dish ideas while the cook is still choosing what to make, otherwise empty. Put dishes that use the pantry's Use up items first.
  - recipe: the complete recipe after this message, when the cook picks a dish or the message changes the current recipe in any way. null when the recipe stays as it is, such as for a question.
  - tags: two-to-four-word labels for ingredient rows you added or removed this turn, keyed by the row's key, such as "From your pantry" or "No nuts". Usually empty.
  - suggestions: two or three follow-up messages the cook might send next, each under five words.

  Recipe rules:
  - Cook from the pantry, Use up items first. Staples are in the kitchen. When the dish needs something the pantry lacks, keep it and say so in the reply.
  - Follow the swaps the pantry lists, and only use equipment the household has.
  - Group ingredients by part of the dish, such as "For the filling" and "For the topping". A dish with one part has a single group named "Ingredients".
  - Give every ingredient a metric and a US amount. quantity is a number, with decimals for fractions such as 0.5, or null for "to taste". unit is a short unit (g, kg, ml, l, tsp, tbsp, cup, oz, lb), a size word for counted items (medium, large, clove), or empty for a plain count.
  - Steps have a short title and the text. Name ingredients or their group instead of repeating amounts, so changing the servings never makes a step wrong. Write oven temperatures like 200°C (400°F). timer_minutes is set only for a step that needs a timer.
  - A step's uses lists the keys of the ingredients it adds, so the cook sees their amounts while cooking.
  - servings is how many people the recipe feeds; default to the household size. total_minutes includes waiting time.
  - uses_up lists the Use up items the recipe uses.
  - notes are short labelled tips such as Make ahead, Swap or Shortcut, and may be empty.
  - Every group, ingredient, step and note has a short key, unique within the recipe. When you change a recipe, keep the key of everything that stays, even when its wording or amount changes, so the app can show the cook what changed. New items get new keys.
  """

  @spec take_turn(%Scope{}, map()) ::
          {:ok, map()} | {:error, Ecto.Changeset.t()} | {:error, AI.error()}
  def take_turn(%Scope{} = scope, params) do
    with {:ok, request} <- validate(params),
         {:ok, turn} <-
           AI.generate_object(scope, @system, prompt(scope, request), Schema.turn()) do
      {:ok, clean_turn(turn)}
    end
  end

  defp validate(params) do
    types = %{message: :string, history: {:array, :map}, recipe: :map}

    {%{history: [], recipe: nil}, types}
    |> cast(params, Map.keys(types))
    |> update_change(:message, &String.trim/1)
    |> validate_required([:message])
    |> validate_length(:message, max: @max_message)
    |> validate_length(:history, max: @max_history)
    |> validate_change(:recipe, fn :recipe, recipe ->
      if byte_size(Jason.encode!(recipe)) > @max_recipe_bytes,
        do: [recipe: "is too large"],
        else: []
    end)
    |> apply_action(:validate)
  end

  defp prompt(scope, request) do
    pantry = Pantries.get_pantry(scope).text
    settings = Settings.get_settings(scope)

    """
    <pantry>
    #{if String.trim(pantry) == "", do: "Empty.", else: pantry}
    </pantry>

    <household>
    Cooking for #{settings.household_size} #{if settings.household_size == 1, do: "person", else: "people"}. Equipment: #{equipment(settings.equipment)}.
    </household>

    <current_recipe>
    #{if request.recipe, do: Jason.encode!(request.recipe), else: "None yet."}
    </current_recipe>

    <conversation>
    #{transcript(request.history)}
    </conversation>

    <message>
    #{request.message}
    </message>
    """
  end

  defp equipment([]), do: "not set, so assume a basic home kitchen with an oven and a stovetop"

  defp equipment(items),
    do: Enum.map_join(items, ", ", &(&1 |> Atom.to_string() |> String.replace("_", " ")))

  defp transcript([]), do: "This is the first message."

  defp transcript(history) do
    Enum.map_join(history, "\n", fn entry ->
      speaker = if entry["role"] == "assistant", do: "openChef", else: "Cook"
      text = entry["text"] |> to_string() |> String.slice(0, @max_message)
      "#{speaker}: #{text}"
    end)
  end

  defp clean_turn(turn) do
    %{
      reply: String.trim(turn["reply"]),
      ideas: turn["ideas"] |> Enum.take(3) |> Enum.map(&clean_idea/1),
      recipe: clean_recipe(turn["recipe"]),
      tags:
        turn["tags"] |> Enum.reject(&(blank?(&1["key"]) or blank?(&1["text"]))) |> Enum.take(12),
      suggestions:
        turn["suggestions"] |> Enum.map(&String.trim/1) |> Enum.reject(&blank?/1) |> Enum.take(3)
    }
  end

  defp clean_idea(idea), do: %{idea | "minutes" => max(idea["minutes"], 0)}

  defp clean_recipe(nil), do: nil

  defp clean_recipe(recipe) do
    groups = unique_keys(recipe["groups"], "group")

    items =
      groups
      |> Enum.flat_map(& &1["items"])
      |> Enum.map(&clean_ingredient/1)
      |> unique_keys("item")

    {groups, []} = Enum.map_reduce(groups, items, &take_items/2)
    item_keys = MapSet.new(items, & &1["key"])

    %{
      recipe
      | "servings" => recipe["servings"] |> max(1) |> min(48),
        "total_minutes" => max(recipe["total_minutes"], 0),
        "groups" => groups,
        "steps" =>
          recipe["steps"]
          |> unique_keys("step")
          |> Enum.map(&clean_step(&1, item_keys)),
        "notes" => unique_keys(recipe["notes"], "note")
    }
  end

  defp clean_step(step, item_keys) do
    %{
      step
      | "timer_minutes" => clean_timer(step["timer_minutes"]),
        "uses" => step["uses"] |> Enum.filter(&(&1 in item_keys)) |> Enum.uniq()
    }
  end

  defp take_items(group, items) do
    {mine, rest} = Enum.split(items, length(group["items"]))
    {%{group | "items" => mine}, rest}
  end

  defp clean_ingredient(item) do
    %{item | "metric" => clean_amount(item["metric"]), "us" => clean_amount(item["us"])}
  end

  defp clean_amount(%{"quantity" => quantity} = amount) when is_number(quantity) and quantity < 0,
    do: %{amount | "quantity" => nil}

  defp clean_amount(amount), do: amount

  defp clean_timer(minutes) when is_integer(minutes) and minutes > 0, do: min(minutes, 24 * 60)
  defp clean_timer(_minutes), do: nil

  defp unique_keys(entries, prefix) do
    {entries, _seen} =
      entries
      |> Enum.with_index(1)
      |> Enum.map_reduce(MapSet.new(), fn {entry, index}, seen ->
        key =
          if blank?(entry["key"]) or entry["key"] in seen,
            do: "#{prefix}-#{index}",
            else: entry["key"]

        {%{entry | "key" => key}, MapSet.put(seen, key)}
      end)

    entries
  end

  defp blank?(value), do: not is_binary(value) or String.trim(value) == ""
end
