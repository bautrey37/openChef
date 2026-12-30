defmodule OpenChef.AI.Allowance do
  @moduledoc """
  The daily number of AI requests a household may make, from `AI_DAILY_LIMIT`. Days are UTC.
  """
  use Ecto.Schema
  import Ecto.Query

  alias OpenChef.Accounts.Scope
  alias OpenChef.AI.Allowance
  alias OpenChef.Repo

  @primary_key false
  schema "ai_usage" do
    field :household_id, :id, primary_key: true
    field :day, :date, primary_key: true
    field :requests, :integer
  end

  @doc """
  Runs `fun` if the household has a request left today. A request the AI service couldn't answer
  is given back.
  """
  def spend(%Scope{} = scope, fun) do
    case Application.get_env(:openchef, :ai_daily_limit) do
      nil -> fun.()
      limit -> spend(scope, limit, fun)
    end
  end

  defp spend(scope, limit, fun) do
    day = Date.utc_today()

    if take(scope, day, limit) do
      with {:error, reason} = error when reason in [:unavailable, :not_configured] <- fun.() do
        give_back(scope, day)
        error
      end
    else
      {:error, :daily_limit}
    end
  end

  # One statement checks and counts, so requests sent together can't both take the last one.
  defp take(scope, day, limit) do
    row = %{household_id: scope.household_id, day: day, requests: 1}
    another = from a in Allowance, where: a.requests < ^limit, update: [inc: [requests: 1]]

    {count, _} =
      Repo.insert_all(Allowance, [row],
        on_conflict: another,
        conflict_target: [:household_id, :day]
      )

    count == 1
  end

  defp give_back(scope, day) do
    from(a in Allowance, where: a.household_id == ^scope.household_id and a.day == ^day)
    |> Repo.update_all(inc: [requests: -1])
  end
end
