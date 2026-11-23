defmodule OpenChef.Accounts.Scope do
  alias OpenChef.Accounts.User

  defstruct user: nil, household_id: nil

  def for_user(%User{} = user), do: %__MODULE__{user: user, household_id: user.household_id}
  def for_user(nil), do: nil
end
