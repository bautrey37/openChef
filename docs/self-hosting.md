# Self-hosting

Run openChef on your own server with Docker. Your phone and computer reach it over [Tailscale](https://tailscale.com), so nothing is open to the internet.

## What you need

- **A computer that stays on, with Docker.** The server image is published for amd64 and arm64, such as a Raspberry Pi. The arm64 image isn't tested yet: if you run it, say how it went in [#35](https://github.com/bautrey37/openChef/issues/35).
- **A Tailscale account.** Tailscale runs in its own container, so the host needs neither Tailscale nor an open port. Every phone or computer that uses openChef needs Tailscale too.
- **An Anthropic API key.** Recipes come from Claude, and Anthropic bills your account for each request. Without a key, everything else works and the Cook tab says recipes aren't set up.

## Set it up

1. In the Tailscale admin console, turn on HTTPS certificates (DNS page) and generate an auth key (Settings → Keys) that is neither reusable nor ephemeral.
2. On the server:

   ```bash
   git clone https://github.com/bautrey37/openChef
   cd openChef
   cat > .env <<EOF
   TS_AUTHKEY=tskey-auth-...
   POSTGRES_PASSWORD=$(openssl rand -hex 32)
   ANTHROPIC_API_KEY=sk-ant-...
   EOF
   chmod 600 .env
   docker compose up -d
   docker compose exec server bin/openchef rpc 'OpenChef.Accounts.register_user(%{email: "<tailscale login>"})'
   ```

3. In the admin console, disable key expiry on the new `openchef` machine, or it drops off the tailnet after 180 days. The auth key now shows as invalidated: it is single-use, and the machine keeps its identity in the `tsstate` volume.

openChef is at `https://openchef.<your tailnet>.ts.net`. Open it in a browser, or enter it in the [phone app](#phone-app). For another name, change `hostname` in `compose.yaml` before the first start.

From a device on your tailnet, `curl -X POST https://openchef.<your tailnet>.ts.net/api/session/tailscale` returns a token, or 401 if that device's Tailscale login isn't added.

How to use the app is in the [user guide](user-guide.md).

## Add people

There are no passwords. The server runs behind `tailscale serve`, which tells it the Tailscale login of whoever is calling, and only logins added as users get in. Add one on the server:

```bash
docker compose exec server bin/openchef rpc 'OpenChef.Accounts.register_user(%{email: "<tailscale login>"})'
```

## Phone app

Install the signed APK from the [latest release](https://github.com/bautrey37/openChef/releases/latest). The phone needs Tailscale on, logged in as a user the server knows. At login, enter your server's full `https://` address. Android blocks plain HTTP.

After that, the app [updates itself](user-guide.md#updates).

## Update the server

```bash
git pull && docker compose pull && docker compose up -d
```

Migrations run on every start. What changed is in the [changelog](../CHANGELOG.md).

To keep the server on the release your phone app is on, set `OPENCHEF_VERSION` in `.env` to that version, such as `0.2.0`; it then gets no fixes until you change it. To build from source instead, run `docker compose up -d --build`.

## Settings

These go in `.env`. Run `docker compose up -d` after a change.

| Name | What it does |
|---|---|
| `TS_AUTHKEY` | Adds the server to your tailnet on the first start |
| `POSTGRES_PASSWORD` | Database password, set before the first start |
| `ANTHROPIC_API_KEY` | Lets the server ask Claude for recipes |
| `OPENCHEF_AI_MODEL` | Picks another Claude model (default `claude-opus-5-5`) |
| `OPENCHEF_VERSION` | Keeps the server on one release (default: the newest code) |

Logs: `docker compose logs -f server`.

## Keep it private

The server shares the Tailscale container's network and listens only on 127.0.0.1 (`PHX_IP`), so `tailscale serve` is the only way in. Keep it that way: it trusts the Tailscale login header, so anything that reaches port 4000 directly can log in as any user. The server refuses to start if `PHX_IP` isn't a loopback address. A container IP is no barrier, since the Docker host and its host-network containers can reach those.

What openChef sends to other services is in [Privacy](privacy.md).
