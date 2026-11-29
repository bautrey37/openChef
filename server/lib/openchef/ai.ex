defmodule OpenChef.AI do
  @moduledoc """
  Calls Claude's Messages API and returns JSON that matches a given schema.
  """

  require Logger

  @api_version "2026-10-21"
  @fallback_beta "server-side-fallback-2026-07-01"
  @max_tokens 16_000

  @type error :: :not_configured | :unavailable | :refused | :incomplete | :invalid_output

  @spec generate_object(String.t(), String.t(), map()) :: {:ok, map()} | {:error, error()}
  def generate_object(system, prompt, schema) do
    config = Application.fetch_env!(:openchef, __MODULE__)

    with {:ok, api_key} <- api_key(config),
         {:ok, body} <- post(config, api_key, request_body(config, system, prompt, schema)),
         {:ok, text} <- output_text(body) do
      decode(text)
    end
  end

  defp api_key(config) do
    case config[:api_key] do
      key when is_binary(key) and key != "" -> {:ok, key}
      _ -> {:error, :not_configured}
    end
  end

  defp request_body(config, system, prompt, schema) do
    %{
      model: Keyword.fetch!(config, :model),
      max_tokens: @max_tokens,
      system: system,
      messages: [%{role: "user", content: prompt}],
      output_config: %{
        effort: Keyword.fetch!(config, :effort),
        format: %{type: "json_schema", schema: schema}
      },
      fallbacks: "default"
    }
  end

  defp post(config, api_key, body) do
    [
      base_url: Keyword.fetch!(config, :base_url),
      url: "/v1/messages",
      json: body,
      headers: [
        {"x-api-key", api_key},
        {"anthropic-version", @api_version},
        {"anthropic-beta", @fallback_beta}
      ],
      receive_timeout: 180_000,
      retry: false
    ]
    |> Keyword.merge(Keyword.get(config, :req_options, []))
    |> Req.post()
    |> case do
      {:ok, %Req.Response{status: 200, body: body}} ->
        {:ok, body}

      {:ok, %Req.Response{status: status}} when status in [401, 403] ->
        Logger.error("Claude rejected the API key (status #{status})")
        {:error, :not_configured}

      {:ok, %Req.Response{status: status}} ->
        Logger.warning("Claude request failed with status #{status}")
        {:error, :unavailable}

      {:error, exception} ->
        Logger.warning("Claude request failed: #{Exception.message(exception)}")
        {:error, :unavailable}
    end
  end

  defp output_text(%{"stop_reason" => "refusal"}), do: {:error, :refused}
  defp output_text(%{"stop_reason" => "max_tokens"}), do: {:error, :incomplete}

  defp output_text(%{"content" => content}) when is_list(content) do
    case for(%{"type" => "text", "text" => text} <- content, do: text) do
      [] -> {:error, :invalid_output}
      texts -> {:ok, Enum.join(texts)}
    end
  end

  defp output_text(_body), do: {:error, :invalid_output}

  defp decode(text) do
    case Jason.decode(text) do
      {:ok, object} when is_map(object) -> {:ok, object}
      _ -> {:error, :invalid_output}
    end
  end
end
