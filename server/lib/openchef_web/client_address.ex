defmodule OpenChefWeb.ClientAddress do
  @moduledoc """
  Identifies who a request comes from, for limits. Behind a proxy that is the header named by
  `CLIENT_IP_HEADER`, which must be one the proxy always sets itself.
  """
  import Plug.Conn, only: [get_req_header: 2]

  def get(conn) do
    with header when is_binary(header) <- Application.get_env(:openchef, :client_ip_header),
         [value] <- get_req_header(conn, header),
         {:ok, address} <- value |> String.to_charlist() |> :inet.parse_strict_address() do
      network(address)
    else
      _ -> network(conn.remote_ip)
    end
  end

  defp network({0, 0, 0, 0, 0, 0xFFFF, _, _} = address),
    do: address |> :inet.ipv4_mapped_ipv6_address() |> network()

  # One IPv6 customer usually holds a whole /64, so its addresses count as one client.
  defp network({a, b, c, d, _, _, _, _}), do: {:ipv6, {a, b, c, d}}
  defp network(address), do: {:ipv4, address}
end
