defmodule OpenChef.Accounts.LoginEmail do
  import Swoosh.Email

  def build(user, code) do
    new()
    |> to(user.email)
    |> from(sender(Application.fetch_env!(:openchef, :mail_from)))
    |> subject("#{code} is your openChef code")
    |> text_body("""
    Your openChef code is #{code}

    It works once, for 10 minutes.

    If you didn't ask for it, you can ignore this email. Don't share the code with anyone.
    """)
  end

  def sender(mail_from) do
    case Regex.run(~r/^\s*(.*?)\s*<([^<>]+)>\s*$/, mail_from, capture: :all_but_first) do
      [name, address] -> {name, address}
      nil -> {"", String.trim(mail_from)}
    end
  end
end
