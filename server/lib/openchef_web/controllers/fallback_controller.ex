defmodule OpenChefWeb.FallbackController do
  use OpenChefWeb, :controller

  def call(conn, {:error, %Ecto.Changeset{} = changeset}) do
    conn
    |> put_status(:unprocessable_entity)
    |> put_view(json: OpenChefWeb.ChangesetJSON)
    |> render(:error, changeset: changeset)
  end

  def call(conn, {:error, reason}) when reason in [:unauthorized, :invalid_token] do
    conn
    |> put_status(:unauthorized)
    |> put_view(json: OpenChefWeb.ErrorJSON)
    |> render(:"401")
  end

  def call(conn, {:error, :bad_request}) do
    conn
    |> put_status(:bad_request)
    |> put_view(json: OpenChefWeb.ErrorJSON)
    |> render(:"400")
  end
end
