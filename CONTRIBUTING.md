# Contributing

openChef is early, so expect things to change. Help of any size is welcome.

## Ways to help

- **Run it.** [Self-host it](docs/self-hosting.md) and say where the steps broke or were unclear.
- **Report bugs.** Say what you did, what you expected and what happened, and whether you used the phone app or a browser.
- **Suggest ideas.** Check [ROADMAP.md](ROADMAP.md) first: it lists what is planned, undecided and not planned.
- **Fix the docs,** including the [user guide](docs/user-guide.md).
- **Take a [help wanted](https://github.com/bautrey37/openChef/labels/help%20wanted) issue.** These are ready for anyone to pick up, and some need no code, such as writing test pantries or testing on a device you own.
- **Write code.** Pick an open issue, or open one first for anything bigger than a small fix so we can agree on the approach.

## Get in touch

Use [GitHub issues](https://github.com/bautrey37/openChef/issues) for bugs, ideas and questions. Report security problems privately instead, as [SECURITY.md](SECURITY.md) describes.

## Pull requests

Setup, checks and commit rules are in [AGENTS.md](AGENTS.md). Run the checks before you open a pull request; CI runs the same ones.

By contributing, you agree that your work is licensed under the [AGPL-3.0](LICENSE), like the rest of openChef.

## Test a branch on staging

To try a branch's server and app together before it merges, run a staging copy next to your openChef. It has its own Tailscale name, database and login, so your data stays untouched.

1. Generate another auth key, as in [Self-hosting](docs/self-hosting.md#set-it-up).
2. On the server, next to your `openChef` folder:

   ```bash
   git clone https://github.com/bautrey37/openChef openchef-staging
   cd openchef-staging
   cat > .env <<EOF
   COMPOSE_FILE=compose.yaml:compose.staging.yaml
   TS_AUTHKEY=tskey-auth-...
   POSTGRES_PASSWORD=$(openssl rand -hex 32)
   ANTHROPIC_API_KEY=sk-ant-...
   EOF
   chmod 600 .env
   ```

   `COMPOSE_FILE` points every `docker compose` command in this folder at staging.
3. To start with a copy of your data, run this before the first start. Otherwise, [add your login](docs/self-hosting.md#add-people) afterwards.

   ```bash
   docker compose up -d --wait db
   (cd ../openChef && docker compose exec -T db pg_dump -U postgres openchef) | docker compose exec -T db psql -q -U postgres openchef
   ```

4. Put a branch on it, and again whenever the branch changes:

   ```bash
   git fetch origin && git checkout --detach origin/<branch>
   docker compose up -d --build
   ```

5. The first time, disable key expiry on the new `openchef-staging` machine.

Staging is at `https://openchef-staging.<your tailnet>.ts.net` and serves the branch's server and web app. On the phone, install a debug APK, which installs as "openChef Test" next to openChef, and enter the staging address at login.
