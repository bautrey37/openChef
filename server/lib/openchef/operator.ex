defmodule OpenChef.Operator do
  @moduledoc """
  The commands the person running a server uses to manage who can sign in.
  """
  alias OpenChef.Accounts
  alias OpenChef.Accounts.User

  def run("invite", [email]) do
    with nil <- Accounts.get_user_by_email(email),
         {:ok, user} <- Accounts.register_user(%{email: email}) do
      {:ok, "Added #{user.email}. #{invitation()}"}
    else
      %User{} = user -> {:error, "#{user.email} is already a user. Nothing changed."}
      {:error, _changeset} -> {:error, "#{email} isn't a valid email address. Nothing changed."}
    end
  end

  def run("sign-out", [email]) do
    with_user(email, fn user ->
      sessions =
        case Accounts.end_sessions(user) do
          1 -> "1 session"
          count -> "#{count} sessions"
        end

      {:ok, "Ended #{sessions} of #{user.email}. They can sign in again, and their data is kept."}
    end)
  end

  def run("remove", [email]) do
    with_user(email, fn user ->
      case Accounts.remove_user(user) do
        {:ok, :household_deleted} ->
          {:ok, "Removed #{user.email} and their household's data."}

        {:ok, :household_kept} ->
          {:ok, "Removed #{user.email}. Someone else is in their household, so its data is kept."}
      end
    end)
  end

  def run("users", []) do
    case Accounts.list_users() do
      [] -> {:ok, "No users yet. Add one with: bin/invite <email>"}
      users -> {:ok, users_table(users)}
    end
  end

  def run("users", _args), do: {:error, "Usage: bin/users"}

  def run(name, _args), do: {:error, "Usage: bin/#{name} <email>"}

  defp with_user(email, fun) do
    case Accounts.get_user_by_email(email) do
      nil -> {:error, "#{email} isn't a user. Nothing changed."}
      user -> fun.(user)
    end
  end

  defp users_table(users) do
    width = users |> Enum.map(&String.length(&1.email)) |> Enum.max()

    Enum.map_join(users, "\n", fn user ->
      "#{String.pad_trailing(user.email, width)}  added #{date(user.inserted_at)}  #{signed_in(user)}"
    end)
  end

  defp signed_in(%User{first_signed_in_at: nil}), do: "not signed in yet"

  defp signed_in(user) do
    "first signed in #{date(user.first_signed_in_at)}  last signed in #{date(user.last_signed_in_at)}"
  end

  defp date(datetime), do: datetime |> DateTime.to_date() |> Date.to_iso8601()

  # openChef sends no invitation, so this is what the operator passes on.
  defp invitation do
    case System.get_env("PHX_HOST") do
      host when host in [nil, ""] -> "They can sign in now."
      host -> "Send them this address to sign in: https://#{host}"
    end
  end
end
