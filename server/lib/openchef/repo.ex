defmodule OpenChef.Repo do
  use Ecto.Repo,
    otp_app: :openchef,
    adapter: Ecto.Adapters.Postgres
end
