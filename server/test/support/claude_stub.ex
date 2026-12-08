defmodule OpenChef.ClaudeStub do
  def stub_claude(response) do
    test = self()

    Req.Test.stub(OpenChef.AI, fn conn ->
      {:ok, body, conn} = Plug.Conn.read_body(conn)
      send(test, {:claude_request, conn.req_headers, Jason.decode!(body)})

      case response do
        {status, body} -> conn |> Plug.Conn.put_status(status) |> Req.Test.json(body)
        body -> Req.Test.json(conn, body)
      end
    end)
  end

  def message(object, stop_reason \\ "end_turn") do
    %{
      "stop_reason" => stop_reason,
      "content" => [
        %{"type" => "thinking", "thinking" => ""},
        %{"type" => "text", "text" => Jason.encode!(object)}
      ]
    }
  end
end
