defmodule OpenChef.Accounts.LoginCode do
  use Ecto.Schema
  import Ecto.Query
  alias OpenChef.Accounts.LoginCode

  @validity_in_minutes 10
  @max_wrong_tries 5

  @primary_key false
  schema "login_codes" do
    field :code_hash, :binary
    field :wrong_tries, :integer, default: 0
    field :expires_at, :utc_datetime
    belongs_to :user, OpenChef.Accounts.User, primary_key: true
  end

  def build(user) do
    code =
      :crypto.strong_rand_bytes(8)
      |> :binary.decode_unsigned()
      |> rem(1_000_000)
      |> Integer.to_string()
      |> String.pad_leading(6, "0")

    {code,
     %LoginCode{
       user_id: user.id,
       code_hash: hash(user.id, code),
       expires_at: DateTime.add(DateTime.utc_now(:second), @validity_in_minutes, :minute)
     }}
  end

  def usable_query(user) do
    from c in LoginCode,
      where: c.user_id == ^user.id,
      where: c.expires_at > ^DateTime.utc_now(:second),
      where: c.wrong_tries < @max_wrong_tries,
      lock: "FOR UPDATE"
  end

  def wrong_try_changeset(%LoginCode{} = login_code),
    do: Ecto.Changeset.change(login_code, wrong_tries: login_code.wrong_tries + 1)

  def matches?(%LoginCode{} = login_code, code),
    do: Plug.Crypto.secure_compare(login_code.code_hash, hash(login_code.user_id, code))

  # Six digits can be guessed from a plain hash, so the hash needs a key the database doesn't hold.
  defp hash(user_id, code) do
    key = OpenChefWeb.Endpoint.config(:secret_key_base)
    :crypto.mac(:hmac, :sha256, key, "login code:#{user_id}:#{code}")
  end
end
