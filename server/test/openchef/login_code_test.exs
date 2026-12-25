defmodule OpenChef.LoginCodeTest do
  use OpenChef.DataCase, async: true

  import OpenChef.AccountsFixtures

  alias OpenChef.Accounts
  alias OpenChef.Accounts.LoginCode

  setup do
    user = user_fixture()
    %{user: user, code: Accounts.create_login_code(user)}
  end

  defp wrong(code), do: if(code == "000000", do: "111111", else: "000000")

  defp age_code(user, minutes) do
    from(c in LoginCode, where: c.user_id == ^user.id)
    |> update([c], set: [expires_at: datetime_add(c.expires_at, ^(-minutes), "minute")])
    |> Repo.update_all([])
  end

  test "a code has six digits and is stored only as a hash", %{user: user, code: code} do
    assert code =~ ~r/\A\d{6}\z/

    stored = Repo.get_by!(LoginCode, user_id: user.id)
    refute stored.code_hash == code
    refute stored.code_hash == :crypto.hash(:sha256, code)
  end

  test "the right code logs its user in, whatever the case of the address", ctx do
    assert {:ok, {user, token, _expires_at}} =
             Accounts.log_in_with_code(String.upcase(ctx.user.email), ctx.code)

    assert user.id == ctx.user.id
    assert Accounts.get_user_by_api_token(token).id == ctx.user.id
  end

  test "a code works once", %{user: user, code: code} do
    assert {:ok, _} = Accounts.log_in_with_code(user.email, code)
    assert {:error, :invalid_code} = Accounts.log_in_with_code(user.email, code)
  end

  test "a code works for 10 minutes", %{user: user, code: code} do
    age_code(user, 9)
    assert {:ok, _} = Accounts.log_in_with_code(user.email, code)
  end

  test "a code older than 10 minutes is refused", %{user: user, code: code} do
    age_code(user, 11)
    assert {:error, :invalid_code} = Accounts.log_in_with_code(user.email, code)
  end

  test "four wrong tries leave the code working", %{user: user, code: code} do
    for _ <- 1..4, do: Accounts.log_in_with_code(user.email, wrong(code))
    assert {:ok, _} = Accounts.log_in_with_code(user.email, code)
  end

  test "five wrong tries block the right code until a new one", %{user: user, code: code} do
    for _ <- 1..5 do
      assert {:error, :invalid_code} = Accounts.log_in_with_code(user.email, wrong(code))
    end

    assert {:error, :invalid_code} = Accounts.log_in_with_code(user.email, code)

    new_code = Accounts.create_login_code(user)
    assert {:ok, _} = Accounts.log_in_with_code(user.email, new_code)
  end

  test "a new code replaces the one before", %{user: user, code: code} do
    new_code = Accounts.create_login_code(user)

    if new_code != code do
      assert {:error, :invalid_code} = Accounts.log_in_with_code(user.email, code)
    end

    assert {:ok, _} = Accounts.log_in_with_code(user.email, new_code)
  end

  test "a code works only for the address it was sent to", %{code: code} do
    other = user_fixture()
    assert {:error, :invalid_code} = Accounts.log_in_with_code(other.email, code)
    assert {:error, :invalid_code} = Accounts.log_in_with_code("nobody@example.com", code)
  end

  test "a code is deleted with its user", %{user: user} do
    Repo.delete!(user)
    refute Repo.get_by(LoginCode, user_id: user.id)
  end
end
