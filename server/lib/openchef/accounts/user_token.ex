defmodule OpenChef.Accounts.UserToken do
  use Ecto.Schema
  import Ecto.Query
  alias OpenChef.Accounts.UserToken

  @hash_algorithm :sha256
  @rand_size 32
  @api_validity_in_days 30

  schema "users_tokens" do
    field :token, :binary
    field :context, :string
    field :expires_at, :utc_datetime
    belongs_to :user, OpenChef.Accounts.User

    timestamps(type: :utc_datetime, updated_at: false)
  end

  # Only a hash is stored, so a database leak does not leak usable tokens.
  def build_api_token(user) do
    token = :crypto.strong_rand_bytes(@rand_size)

    {Base.url_encode64(token, padding: false),
     %UserToken{
       token: :crypto.hash(@hash_algorithm, token),
       context: "api",
       expires_at: new_expiry(),
       user_id: user.id
     }}
  end

  def new_expiry, do: DateTime.add(DateTime.utc_now(:second), @api_validity_in_days, :day)

  def by_api_token_query(token) when is_binary(token) do
    case Base.url_decode64(token, padding: false) do
      {:ok, decoded} ->
        hashed = :crypto.hash(@hash_algorithm, decoded)
        {:ok, from(UserToken, where: [token: ^hashed, context: "api"])}

      :error ->
        :error
    end
  end

  def by_api_token_query(_token), do: :error

  def verify_api_token_query(token) do
    with {:ok, query} <- by_api_token_query(token) do
      {:ok,
       from(t in query,
         join: user in assoc(t, :user),
         where: t.expires_at > ^DateTime.utc_now(:second),
         select: {user, t}
       )}
    end
  end
end
