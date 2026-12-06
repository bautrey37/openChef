<div align="center">

# OpenChef

**A self-hosted kitchen app that cooks from what you already have.**

Keep your pantry as plain text, get recipes built from it,<br>
and cook with the recipe pinned on your phone.

[![CI](https://github.com/bautrey37/openchef/actions/workflows/ci.yml/badge.svg)](https://github.com/bautrey37/openchef/actions/workflows/ci.yml)

</div>

> [!NOTE]
> OpenChef is early. Version 0.1 is in progress.

## Why OpenChef

Self-hosted recipe apps and pantry apps each cover part of cooking at home. OpenChef links them: it keeps a short pantry, knows your allergies and diet, and asks an AI for recipes that use what you have, starting with what needs using up.

It runs on your own server and your phone reaches it over Tailscale, so nothing is open to the internet. The only outside call is the recipe request to the AI.

## Features in v0.1

- **Pantry:** one plain-text block in three parts: staples, use up, and swaps. No amounts or expiry dates to keep up to date.
- **Settings:** allergies, diet, dislikes, household size and equipment. Allergies are blocked in code, not just asked of the AI.
- **Recipes:** "What can I cook?" gives three one-line ideas, then the full recipe for the one you pick. Servings are adjustable.
- **Cook view:** the recipe stays pinned on screen and you tick off steps as you go.
- **Cooked:** the AI suggests pantry edits and you confirm them.
- **Phone or browser:** use the Android app, or open your server's address in a browser.

Later: substitutes from what is in stock, barcode scanning and a shopping list.

## Quick start

For development. You need Docker and the versions in `.tool-versions`.

```bash
git clone https://github.com/bautrey37/openchef
cd openchef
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

Open <http://localhost:5173>, leave the server address empty, and log in. The dev server logs you in as `dev@openchef.local`, standing in for Tailscale.

## Self-hosting

On a server with Docker and Tailscale, with HTTPS turned on for your tailnet:

```bash
git clone https://github.com/bautrey37/openchef
cd openchef
cat > .env <<EOF
POSTGRES_PASSWORD=$(openssl rand -hex 32)
SECRET_KEY_BASE=$(openssl rand -hex 64)
ANTHROPIC_API_KEY=sk-ant-...
EOF
docker compose up -d --build
tailscale serve --bg 4000
docker compose exec server bin/openchef rpc 'OpenChef.Accounts.register_user(%{email: "<tailscale login>"})'
```

`tailscale serve` prints the `https://` address. Open it in a browser, or enter it in the phone app. Migrations run on every start, so to update, `git pull` and run `docker compose up -d --build` again. `OPENCHEF_AI_MODEL` also goes in `.env`.

The server listens on `127.0.0.1:4000` only. Keep it that way: it trusts the Tailscale login header, so anything that reaches the port directly can log in as any user.

## Login

There are no passwords. The server runs behind `tailscale serve`, which tells it the Tailscale login of whoever is calling, and only logins added as users get in. Add one with `OpenChef.Accounts.register_user(%{email: "<tailscale login>"})`.

## Phone app

Install the signed APK from the latest release under **Releases**. Releases are cut by hand when a milestone is done; see [docs/releasing.md](docs/releasing.md). CI also builds a debug APK on every push, zipped under **Actions** as `openchef-debug-apk`. The phone needs Tailscale on, logged in as a user the server knows. At login, enter your server's full `https://` address. Android blocks plain HTTP.

## License

Not chosen yet.

## Inspiration

- [openGym](https://github.com/DuarteSantos8/openGym): a self-hosted gym tracker with an Android app. OpenChef follows its approach: your own server plus a React and Capacitor phone app.
- [Claude's recipe cards](https://support.claude.com/en/articles/13641943): adjustable servings and a step-by-step cooking mode, which the cook view builds on.
