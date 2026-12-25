defmodule OpenChefWeb.FallbackController do
  use OpenChefWeb, :controller

  def call(conn, {:error, %Ecto.Changeset{} = changeset}) do
    conn
    |> put_status(:unprocessable_entity)
    |> put_view(json: OpenChefWeb.ChangesetJSON)
    |> render(:error, changeset: changeset)
  end

  def call(conn, {:error, reason})
      when reason in [:unauthorized, :invalid_token, :invalid_code] do
    conn
    |> put_status(:unauthorized)
    |> put_view(json: OpenChefWeb.ErrorJSON)
    |> render(:"401")
  end

  def call(conn, {:error, :rate_limited}) do
    conn
    |> put_status(:too_many_requests)
    |> put_view(json: OpenChefWeb.ErrorJSON)
    |> render(:"429")
  end

  def call(conn, {:error, :not_found}) do
    conn
    |> put_status(:not_found)
    |> put_view(json: OpenChefWeb.ErrorJSON)
    |> render(:"404")
  end

  def call(conn, {:error, reason})
      when reason in [
             :daily_limit,
             :not_configured,
             :unavailable,
             :refused,
             :incomplete,
             :invalid_output
           ] do
    status =
      case reason do
        :daily_limit -> :too_many_requests
        :not_configured -> :service_unavailable
        _ -> :bad_gateway
      end

    conn
    |> put_status(status)
    |> json(%{
      errors: %{detail: Plug.Conn.Status.reason_phrase(Plug.Conn.Status.code(status)), ai: reason}
    })
  end
end
