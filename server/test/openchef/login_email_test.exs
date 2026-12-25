defmodule OpenChef.LoginEmailTest do
  use OpenChef.DataCase, async: true

  import OpenChef.AccountsFixtures

  alias OpenChef.Accounts
  alias OpenChef.Accounts.LoginEmail

  test "the sender's name and address are told apart" do
    assert LoginEmail.sender("openChef <login@example.com>") == {"openChef", "login@example.com"}
    assert LoginEmail.sender("login@example.com") == {"", "login@example.com"}
  end

  test "a known address gets one email with a working code and no link" do
    user = user_fixture()
    assert :ok = Accounts.send_login_code(user.email)

    assert_receive {:email, email}, 1000
    refute_receive {:email, _}, 50

    assert email.to == [{"", user.email}]
    assert [code] = Regex.run(~r/\b\d{6}\b/, email.text_body)
    assert email.subject =~ code
    refute email.text_body =~ ~r/https?:|www\./
    assert email.html_body == nil

    assert {:ok, _} = Accounts.log_in_with_code(user.email, code)
  end

  test "the email goes to the address the operator added, whatever case was typed" do
    user = user_fixture()
    Accounts.send_login_code(String.upcase(user.email))

    assert_receive {:email, email}, 1000
    assert email.to == [{"", user.email}]
  end

  test "an unknown address gets nothing" do
    assert :ok = Accounts.send_login_code("nobody@example.com")
    refute_receive {:email, _}, 100
  end

  test "a lookalike address never receives a code" do
    user = user_fixture(email: "irina#{System.unique_integer([:positive])}@example.com")
    lookalike = String.replace(user.email, "i", "İ")
    Accounts.send_login_code(lookalike)

    receive do
      {:email, email} -> assert email.to == [{"", user.email}]
    after
      200 -> :ok
    end
  end

  test "an address with a NUL byte is unknown" do
    refute Accounts.get_user_by_email("ana" <> <<0>> <> "@example.com")
  end
end
