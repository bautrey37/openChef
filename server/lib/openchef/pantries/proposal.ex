defmodule OpenChef.Pantries.Proposal do
  @moduledoc """
  Turns what the cook says they bought or used up into a new pantry text, which the cook applies or discards.
  """

  import Ecto.Changeset

  alias OpenChef.Accounts.Scope
  alias OpenChef.AI
  alias OpenChef.Pantries.Pantry

  @max_note 2_000

  @system """
  You keep the pantry up to date in openChef, a household kitchen app. The pantry is plain text that every recipe request reads as written. It has three parts:
  - Staples: what is always in the kitchen.
  - Use up: what needs cooking soon.
  - Swaps: substitutions the household is happy with, and where each one doesn't work.

  The cook tells you, often by voice, what they bought, used up or ran out of. Answer with:
  - text: the whole pantry text with that change made.
  - reply: one short sentence saying what you changed, or why you changed nothing.

  Rules:
  - Change only what the message is about. Keep every other line, item, note, heading and blank line exactly as written.
  - Something bought that keeps, such as rice, oil or spices, goes under Staples. Fresh food that needs cooking soon, such as meat, fish, most vegetables and leftovers, goes under Use up. Don't add an item that is already in that part.
  - Something used up or run out of comes off the pantry. Something only partly used stays.
  - Write new items the way the pantry already does, such as comma-separated and lowercase. Leave out amounts and dates unless the cook says them, like "half a lemon".
  - Change Swaps only when the cook talks about a substitution.
  - When the part an item belongs in is missing, add its heading on its own line with the item on the next line. Keep the parts in the order Staples, Use up, Swaps.
  - The message may come from speech recognition, so read a misheard word as the food the cook most likely meant.
  - When the message isn't about the pantry, return the text unchanged and say so in the reply.
  """

  @schema %{
    type: "object",
    additionalProperties: false,
    required: ["reply", "text"],
    properties: %{reply: %{type: "string"}, text: %{type: "string"}}
  }

  @spec propose(%Scope{}, map()) ::
          {:ok, map()} | {:error, Ecto.Changeset.t()} | {:error, AI.error()}
  def propose(%Scope{} = scope, params) do
    with {:ok, request} <- validate(params),
         {:ok, proposal} <- AI.generate_object(scope, @system, prompt(request), @schema) do
      {:ok, %{text: proposal["text"], reply: String.trim(proposal["reply"])}}
    end
  end

  defp validate(params) do
    types = %{note: :string, text: :string}

    {%{}, types}
    |> cast(params, Map.keys(types))
    |> validate_required([:note])
    |> validate_length(:note, max: @max_note)
    |> validate_length(:text, max: Pantry.max_length())
    |> apply_action(:validate)
  end

  defp prompt(request) do
    """
    <pantry>
    #{request[:text]}
    </pantry>

    <message>
    #{String.trim(request.note)}
    </message>
    """
  end
end
