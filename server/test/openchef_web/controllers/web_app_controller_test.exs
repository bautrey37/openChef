defmodule OpenChefWeb.WebAppControllerTest do
  use OpenChefWeb.ConnCase, async: false

  @moduletag :tmp_dir

  setup %{tmp_dir: tmp_dir} do
    index = Path.join(tmp_dir, "index.html")
    Application.put_env(:openchef, :web_app_index, index)
    on_exit(fn -> Application.delete_env(:openchef, :web_app_index) end)
    %{index: index}
  end

  test "serves the built app at /", %{conn: conn, index: index} do
    File.write!(index, ~s(<!doctype html><div id="root"></div>))

    conn = get(conn, ~p"/")

    assert html_response(conn, 200) =~ ~s(<div id="root">)
    assert get_resp_header(conn, "cache-control") == ["no-cache"]
    assert get_resp_header(conn, "x-content-type-options") == ["nosniff"]
  end

  test "returns 404 when the app is not built", %{conn: conn} do
    assert conn |> get(~p"/") |> response(404)
  end
end
