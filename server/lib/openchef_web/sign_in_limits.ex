defmodule OpenChefWeb.SignInLimits do
  alias OpenChef.{Accounts, RateLimiter}
  alias OpenChefWeb.ClientAddress

  @codes_per_address 5
  @requests_per_client 60

  def check_code_request(conn, email) do
    with :ok <- check_client(conn),
         do: RateLimiter.hit({:address, Accounts.email_key(email)}, @codes_per_address)
  end

  def check_client(conn),
    do: RateLimiter.hit({:client, ClientAddress.get(conn)}, @requests_per_client)
end
