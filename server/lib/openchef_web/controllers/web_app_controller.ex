defmodule OpenChefWeb.WebAppController do
  use OpenChefWeb, :controller

  def index(conn, _params) do
    index =
      Application.get_env(:openchef, :web_app_index) ||
        Application.app_dir(:openchef, "priv/static/index.html")

    if File.regular?(index) do
      conn
      |> put_resp_content_type("text/html")
      |> put_resp_header("cache-control", "no-cache")
      |> send_file(200, index)
    else
      send_resp(conn, :not_found, "Not found")
    end
  end
end
