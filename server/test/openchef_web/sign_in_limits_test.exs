defmodule OpenChefWeb.SignInLimitsTest do
  use OpenChefWeb.ConnCase, async: true

  import OpenChef.AccountsFixtures

  alias OpenChefWeb.SignInLimits

  test "a sixth code for one address is refused, from any client" do
    email = unique_user_email()
    for _ <- 1..5, do: assert(:ok = SignInLimits.check_code_request(new_client(), email))

    assert {:error, :rate_limited} = SignInLimits.check_code_request(new_client(), email)
    assert :ok = SignInLimits.check_code_request(new_client(), unique_user_email())
  end

  test "other spellings of an address share its limit" do
    email = "irina#{System.unique_integer([:positive])}@example.com"
    lookalike = String.replace(email, "i", "İ")

    for spelling <- [email, String.upcase(email), " #{email} ", lookalike, email <> <<0>>] do
      assert :ok = SignInLimits.check_code_request(new_client(), spelling)
    end

    assert {:error, :rate_limited} = SignInLimits.check_code_request(new_client(), email)
  end

  test "a client's 61st code request or guess is refused, and others are unaffected" do
    client = new_client()

    for _ <- 1..30 do
      assert :ok = SignInLimits.check_code_request(client, unique_user_email())
      assert :ok = SignInLimits.check_client(client)
    end

    assert {:error, :rate_limited} = SignInLimits.check_client(client)
    assert {:error, :rate_limited} = SignInLimits.check_code_request(client, unique_user_email())
    assert :ok = SignInLimits.check_client(new_client())
  end

  test "a very long address is counted without being kept whole" do
    assert byte_size(OpenChef.Accounts.email_key(String.duplicate("a", 100_000))) < 200
  end
end
