defmodule OpenChef.RateLimiter do
  @moduledoc """
  Allows a number of hits per key within any 60 minutes. Kept in memory, so a restart clears it.
  """
  use GenServer

  @window_in_seconds 3600

  def start_link(opts) do
    GenServer.start_link(__MODULE__, nil, name: Keyword.get(opts, :name, __MODULE__))
  end

  def hit(key, limit, now \\ System.monotonic_time(:second), server \\ __MODULE__),
    do: GenServer.call(server, {:hit, key, limit, now})

  @impl true
  def init(_) do
    schedule_sweep()
    {:ok, %{}}
  end

  @impl true
  def handle_call({:hit, key, limit, now}, _from, hits) do
    recent = hits |> Map.get(key, []) |> recent(now)

    if length(recent) < limit do
      {:reply, :ok, Map.put(hits, key, [now | recent])}
    else
      {:reply, {:error, :rate_limited}, Map.put(hits, key, recent)}
    end
  end

  @impl true
  def handle_info({:sweep, now}, hits) do
    schedule_sweep()

    {:noreply,
     for({key, times} <- hits, kept = recent(times, now), kept != [], into: %{}, do: {key, kept})}
  end

  def handle_info(:sweep, hits),
    do: handle_info({:sweep, System.monotonic_time(:second)}, hits)

  defp recent(times, now), do: Enum.filter(times, &(&1 > now - @window_in_seconds))

  defp schedule_sweep,
    do: Process.send_after(self(), :sweep, to_timeout(second: @window_in_seconds))
end
