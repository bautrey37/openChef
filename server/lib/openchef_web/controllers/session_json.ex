defmodule OpenChefWeb.SessionJSON do
  def token(%{token: token, expires_at: expires_at, email: email}) do
    %{token: token, expires_at: expires_at, email: email}
  end
end
