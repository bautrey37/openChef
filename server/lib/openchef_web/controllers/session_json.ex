defmodule OpenChefWeb.SessionJSON do
  def token(%{token: token, expires_at: expires_at}) do
    %{token: token, expires_at: expires_at}
  end
end
