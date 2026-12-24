defmodule OpenChef.LoginEmailFailureTest do
  use OpenChef.DataCase, async: false

  import ExUnit.CaptureLog
  import OpenChef.AccountsFixtures

  alias OpenChef.Accounts

  defmodule FailingAdapter do
    use Swoosh.Adapter

    def deliver(email, config) do
      send(config[:test_pid], :tried)
      [{_name, address}] = email.to

      case config[:failure] do
        :refused -> {:error, {422, %{"message" => "can't send to #{address}: #{email.subject}"}}}
        :timeout -> {:error, %{reason: :timeout, email: address}}
      end
    end
  end

  setup do
    before = Application.fetch_env!(:openchef, OpenChef.Mailer)
    on_exit(fn -> Application.put_env(:openchef, OpenChef.Mailer, before) end)
  end

  for {failure, expected} <- [refused: "answered 422", timeout: "no answer"] do
    test "a failed send (#{failure}) is logged without the address or the code" do
      config = [adapter: FailingAdapter, failure: unquote(failure), test_pid: self()]
      Application.put_env(:openchef, OpenChef.Mailer, config)
      user = user_fixture()

      log =
        capture_log(fn ->
          Accounts.send_login_code(user.email)
          assert_receive :tried, 1000

          for pid <- Task.Supervisor.children(OpenChef.TaskSupervisor) do
            ref = Process.monitor(pid)
            assert_receive {:DOWN, ^ref, _, _, _}, 1000
          end
        end)

      assert log =~ unquote(expected)
      refute log =~ user.email
      refute log =~ ~r/\b\d{6}\b/
    end
  end
end
