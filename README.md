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

It runs on your own server and your phone reaches it over Tailscale, so nothing is open to the internet. The server's only outside calls are its requests to the AI. [Privacy](docs/privacy.md) lists what every part of openChef sends, and to whom.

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

Open <http://localhost:5173>, leave the server address empty, and log in. The dev server logs you in as `dev@openchef.local`, standing in for Tailscale.

## Self-hosting

openChef runs on a server with Docker, and your devices reach it over Tailscale. [Self-hosting](docs/self-hosting.md) covers setup, adding people, updates and settings.

## Phone app

Install the signed APK from the latest release under **Releases**. Releases are cut by hand; see [docs/releasing.md](docs/releasing.md). CI also builds a debug APK on every push, zipped under **Actions** as `openchef-debug-apk`. How to connect it to your server is in [Self-hosting](docs/self-hosting.md#phone-app).

## Contributing

Bug reports, ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

openChef is licensed under the [GNU Affero General Public License v3.0](LICENSE). If you change it and let others use it over a network, such as a hosted service, you must offer them the source code of your changed version.

## Inspiration

- [openGym](https://github.com/DuarteSantos8/openGym): a self-hosted gym tracker with an Android app. openChef follows its approach: your own server plus a React and Capacitor phone app.
- [Claude's recipe cards](https://support.claude.com/en/articles/13641943): adjustable servings and a step-by-step cooking mode, which the cook view builds on.
