<div align="center">

# openChef

**A self-hosted kitchen app that cooks from what you already have.**

Keep track of your pantry, get recipes built from it,<br>
and cook with the recipe pinned on your phone.

[![CI](https://github.com/bautrey37/openChef/actions/workflows/ci.yml/badge.svg)](https://github.com/bautrey37/openChef/actions/workflows/ci.yml)

</div>

> [!NOTE]
> openChef is early: releases before 1.0 are for early users, and things will change.

## Why openChef

Self-hosted recipe apps and pantry apps each cover part of cooking at home. openChef links them: it keeps a short pantry and asks an AI for recipes that use what you have, starting with what needs using up.

You run it on your own server and your phone reaches it over Tailscale, so nothing is open to the internet. The only outside call the server makes is the request to the AI.

A hosted server for invited testers is planned too. That one is reachable from the internet, and people sign in to it by email: see [Your data on a hosted server](docs/user-guide.md#your-data-on-a-hosted-server).

## Features in v0.1

- **Pantry:** one plain-text block in three parts: staples, use up, and swaps. No amounts or expiry dates to keep up to date.
- **Settings:** household size and kitchen equipment, which every recipe takes into account.
- **Recipes:** "What can I cook?" gives three one-line ideas, then the full recipe for the one you pick. Servings are adjustable.
- **Cook view:** the recipe stays pinned on screen and you tick off steps as you go.
- **Phone or browser:** use the Android app, or open your server's address in a browser.

How to use them is in the [user guide](docs/user-guide.md). What comes next is in [ROADMAP.md](ROADMAP.md).

## Quick start

For development. You need Docker and the versions in `.tool-versions`.

```bash
git clone https://github.com/bautrey37/openChef
cd openChef
docker compose -f compose.dev.yaml up -d
cd server
mix setup
mix run -e 'OpenChef.Accounts.register_user(%{email: "dev@openchef.local"})'
ANTHROPIC_API_KEY=sk-ant-... mix phx.server
```

Recipes come from Claude, so the server needs an Anthropic API key in `ANTHROPIC_API_KEY`. Without one, everything else works and the Cook tab says recipes aren't set up. `OPENCHEF_AI_MODEL` picks another model (default `claude-opus-5-5`).

In a second terminal:

```bash
cd app
pnpm install
pnpm dev
```

Open <http://localhost:5173> and log in. The dev server logs you in as `dev@openchef.local`, standing in for Tailscale. To try email sign-in, start the server with `EMAIL_LOGIN=true` and read the codes at <http://localhost:4000/dev/mailbox>.

## Self-hosting

On a server with Docker. Tailscale runs in its own container, so the host needs neither Tailscale nor an open port. The server image is published for amd64 and arm64, such as a Raspberry Pi. The arm64 image isn't tested yet: if you run it, say how it went in [#35](https://github.com/bautrey37/openChef/issues/35).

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
   docker compose exec server bin/invite '<tailscale login>'
   ```

3. In the admin console, disable key expiry on the new `openchef` machine, or it drops off the tailnet after 180 days. The auth key now shows as invalidated: it is single-use, and the machine keeps its identity in the `tsstate` volume.

openChef is at `https://openchef.<your tailnet>.ts.net`. Open it in a browser, or enter it in the phone app. For another name, change `hostname` in `compose.yaml` before the first start. From a device on your tailnet, `curl -X POST https://openchef.<your tailnet>.ts.net/api/session/tailscale` returns a token, or 401 if that device's Tailscale login isn't added.

Migrations run on every start, so to update, run `git pull && docker compose pull && docker compose up -d`. To keep the server on the release your phone app is on, set `OPENCHEF_VERSION` in `.env` to that version, such as `0.2.0`; it then gets no fixes until you change it. To build from source instead, run `docker compose up -d --build`. Logs: `docker compose logs -f server`. `OPENCHEF_AI_MODEL` also goes in `.env`.

The server shares the Tailscale container's network and listens only on 127.0.0.1 (`PHX_IP`), so `tailscale serve` is the only way in. Keep it that way: it trusts the Tailscale login header, so anything that reaches port 4000 directly can log in as any user. The server refuses to start if `PHX_IP` isn't a loopback address. A container IP is no barrier, since the Docker host and its host-network containers can reach those.

## Login

There are no passwords. The server runs behind `tailscale serve`, which tells it the Tailscale login of whoever is calling, and only logins added as users get in.

| Command | What it does |
| --- | --- |
| `docker compose exec server bin/invite '<tailscale login>'` | Adds a user. It sends nothing. |
| `docker compose exec server bin/users` | Lists users and when they signed in. |
| `docker compose exec server bin/sign-out '<tailscale login>'` | Ends their sessions and keeps their data. |
| `docker compose exec server bin/remove '<tailscale login>'` | Removes them, and their household's data unless someone else is in it. |

A server can use email codes instead of Tailscale, for people who don't use it. That needs a public address and an email service: see [docs/hosting.md](docs/hosting.md).

## Phone app

Install the signed APK from the latest release under **Releases**. Releases are cut by hand; see [docs/releasing.md](docs/releasing.md). CI also builds a debug APK on every push, zipped under **Actions** as `openchef-debug-apk`. The phone needs Tailscale on, logged in as a user the server knows. On the first screen, tap **Connect to my server** and enter the part of your server's address between `https://` and `.ts.net`. **Sign in with email** is only for people invited to the hosted server. Android blocks plain HTTP.

## Contributing

Bug reports, ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

openChef is licensed under the [GNU Affero General Public License v3.0](LICENSE). If you change it and let others use it over a network, such as a hosted service, you must offer them the source code of your changed version.

## Inspiration

- [openGym](https://github.com/DuarteSantos8/openGym): a self-hosted gym tracker with an Android app. openChef follows its approach: your own server plus a React and Capacitor phone app.
- [Claude's recipe cards](https://support.claude.com/en/articles/13641943): adjustable servings and a step-by-step cooking mode, which the cook view builds on.
