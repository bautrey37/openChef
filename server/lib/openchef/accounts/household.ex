defmodule OpenChef.Accounts.Household do
  use Ecto.Schema

  schema "households" do
    has_many :users, OpenChef.Accounts.User

    timestamps(type: :utc_datetime)
  end
end
