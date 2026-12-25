defmodule OpenChef.AI do
  @moduledoc """
  Asks Claude for JSON that matches a given schema.
  """

  require Logger

  alias OpenChef.Accounts.Scope
  alias OpenChef.AI.Allowance

  @api_version "2026-10-21"
  @max_tokens 16_000
  # Cloudflare, in front of a hosted server, gives up on an answer after 125 seconds.
  @timeout_in_ms 110_000

  @type error ::
          :daily_limit | :not_configured | :unavailable | :refused | :incomplete | :invalid_output

  @spec generate_object(%Scope{}, String.t(), String.t(), map()) ::
          {:ok, map()} | {:error, error()}
  def generate_object(%Scope{} = scope, system, prompt, schema),
    do: Allowance.spend(scope, fn -> request_object(system, prompt, schema) end)

  defp request_object(system, prompt, schema) do
    config = Application.fetch_env!(:openchef, __MODULE__)

    with {:ok, api_key} <- api_key(config) do
      "anthropic:#{Keyword.fetch!(config, :model)}"
      |> ReqLLM.generate_object(prompt, schema, options(config, api_key, system))
      |> result()
    end
  end

  defp api_key(config) do
    case config[:api_key] do
      key when is_binary(key) and key != "" -> {:ok, key}
      _ -> {:error, :not_configured}
    end
  end

  defp options(config, api_key, system) do
    [
      api_key: api_key,
      system_prompt: system,
      max_tokens: @max_tokens,
      reasoning_effort: Keyword.fetch!(config, :effort),
      receive_timeout: @timeout_in_ms,
      max_retries: 0,
      provider_options: [anthropic_version: @api_version],
      req_http_options: Keyword.get(config, :req_options, [])
    ]
  end

  defp result({:ok, %ReqLLM.Response{finish_reason: :content_filter}}), do: {:error, :refused}
  defp result({:ok, %ReqLLM.Response{finish_reason: :length}}), do: {:error, :incomplete}
  defp result({:ok, %ReqLLM.Response{object: object}}) when is_map(object), do: {:ok, object}
  defp result({:ok, %ReqLLM.Response{}}), do: {:error, :invalid_output}

  defp result({:error, %ReqLLM.Error.API.Request{status: status}}) when status in [401, 403] do
    Logger.error("Claude rejected the API key (status #{status})")
    {:error, :not_configured}
  end

  defp result({:error, error}) do
    Logger.warning("Claude request failed: #{Exception.message(error)}")
    {:error, :unavailable}
  end
end
