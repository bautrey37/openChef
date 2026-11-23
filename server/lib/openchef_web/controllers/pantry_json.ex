defmodule OpenChefWeb.PantryJSON do
  def show(%{pantry: pantry}) do
    %{text: pantry.text, updated_at: pantry.updated_at}
  end
end
