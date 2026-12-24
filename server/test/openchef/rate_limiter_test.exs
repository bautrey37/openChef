defmodule OpenChef.RateLimiterTest do
  use ExUnit.Case, async: true

  alias OpenChef.RateLimiter

  setup do
    name = :"limiter#{System.unique_integer([:positive])}"
    start_supervised!({RateLimiter, name: name})
    %{limiter: name}
  end

  test "allows hits up to the limit and refuses the next", %{limiter: limiter} do
    for second <- 1..5, do: assert(:ok = RateLimiter.hit(:a, 5, second, limiter))
    assert {:error, :rate_limited} = RateLimiter.hit(:a, 5, 6, limiter)
  end

  test "keys don't affect each other", %{limiter: limiter} do
    assert :ok = RateLimiter.hit(:a, 1, 1, limiter)
    assert {:error, :rate_limited} = RateLimiter.hit(:a, 1, 1, limiter)
    assert :ok = RateLimiter.hit(:b, 1, 1, limiter)
  end

  test "the limit holds for any 60 minutes, not per clock hour", %{limiter: limiter} do
    for second <- [0, 3000, 3100], do: assert(:ok = RateLimiter.hit(:a, 3, second, limiter))

    assert {:error, :rate_limited} = RateLimiter.hit(:a, 3, 3599, limiter)
    assert :ok = RateLimiter.hit(:a, 3, 3600, limiter)
    assert {:error, :rate_limited} = RateLimiter.hit(:a, 3, 3700, limiter)
  end

  test "refused hits don't extend the wait", %{limiter: limiter} do
    assert :ok = RateLimiter.hit(:a, 1, 0, limiter)
    assert {:error, :rate_limited} = RateLimiter.hit(:a, 1, 3500, limiter)
    assert :ok = RateLimiter.hit(:a, 1, 3600, limiter)
  end

  test "old keys are forgotten", %{limiter: limiter} do
    RateLimiter.hit(:old, 5, 0, limiter)
    RateLimiter.hit(:recent, 5, 3000, limiter)
    send(limiter, {:sweep, 4000})

    assert Map.keys(:sys.get_state(limiter)) == [:recent]
  end
end
