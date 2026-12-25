defmodule OpenChefWeb.ClientAddressTest do
  use ExUnit.Case, async: false

  import Plug.Conn, only: [put_req_header: 3]

  alias OpenChefWeb.ClientAddress

  defp from(remote_ip), do: %{Plug.Test.conn(:get, "/") | remote_ip: remote_ip}

  defp use_header(_) do
    Application.put_env(:openchef, :client_ip_header, "cf-connecting-ip")
    on_exit(fn -> Application.delete_env(:openchef, :client_ip_header) end)
  end

  test "without a configured header the socket address counts and headers are ignored" do
    conn = {10, 0, 0, 1} |> from() |> put_req_header("cf-connecting-ip", "203.0.113.7")

    assert ClientAddress.get(conn) == ClientAddress.get(from({10, 0, 0, 1}))
    refute ClientAddress.get(conn) == ClientAddress.get(from({203, 0, 113, 7}))
  end

  test "IPv6 addresses in one /64 are one client" do
    a = from({0x2001, 0xDB8, 1, 1, 0, 0, 0, 1})
    b = from({0x2001, 0xDB8, 1, 1, 9, 9, 9, 9})
    c = from({0x2001, 0xDB8, 1, 2, 0, 0, 0, 1})

    assert ClientAddress.get(a) == ClientAddress.get(b)
    refute ClientAddress.get(a) == ClientAddress.get(c)
  end

  test "IPv4 clients on an IPv6 socket stay separate" do
    a = from({0, 0, 0, 0, 0, 0xFFFF, 0x0A00, 0x0001})
    b = from({0, 0, 0, 0, 0, 0xFFFF, 0x0A00, 0x0002})

    assert ClientAddress.get(a) == ClientAddress.get(from({10, 0, 0, 1}))
    refute ClientAddress.get(a) == ClientAddress.get(b)
  end

  describe "behind a proxy" do
    setup :use_header

    test "the header tells clients apart" do
      conn = from({127, 0, 0, 1})
      a = put_req_header(conn, "cf-connecting-ip", "203.0.113.7")
      b = put_req_header(conn, "cf-connecting-ip", "203.0.113.8")

      assert ClientAddress.get(a) == ClientAddress.get(from({203, 0, 113, 7}))
      refute ClientAddress.get(a) == ClientAddress.get(b)
    end

    test "a missing or unreadable header falls back to the socket address" do
      conn = from({127, 0, 0, 1})

      assert ClientAddress.get(put_req_header(conn, "cf-connecting-ip", "nonsense")) ==
               ClientAddress.get(conn)
    end
  end
end
