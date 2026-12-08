# AGENTS.md

openChef is a self-hosted household cooking app: a Phoenix JSON API plus a React app wrapped for Android with Capacitor.

Write the name as openChef in prose and UI, even at the start of a sentence. Code keeps `OpenChef` for Elixir modules and `openchef` for identifiers such as the OTP app, package ID, image and database.

## Layout

- `server/`: Phoenix 1.8 JSON API, PostgreSQL. Its Docker image also serves the built `app/` at `/`, so a browser works without the phone app.
- `app/`: React 19 + Vite, TypeScript; `app/android/` is the Capacitor Android project.
- `compose.dev.yaml`: dev Postgres on `127.0.0.1:5433`.
- `compose.yaml`, `server/Dockerfile` and `tailscale/serve.json`: the self-hosted server, its Postgres and a Tailscale container that serves it over HTTPS, as project `openchef-prod` so it never shares containers or volumes with the dev stack. The image builds from the repo root, because it includes `app/`.
- `.github/workflows/ci.yml`: server checks, app checks and a debug APK artifact. On `main` it also pushes the server image to `ghcr.io/bautrey37/openchef-server` as `latest` and the commit SHA.
- `.github/workflows/release.yml`: run by hand for each release; builds a signed APK and publishes it as release `v<version>`. Signing, secrets and the `CHANGELOG.md` entry: `docs/releasing.md`.

## Setup

Tool versions live in `.tool-versions` and the pnpm version in `app/package.json` `packageManager`. CI reads the same files, so change versions there only. The exception is `server/Dockerfile`, whose `ARG`s pin Elixir, Erlang and Node again: bump them in the same commit.

```sh
docker compose -f compose.dev.yaml up -d
cd server && mix setup && mix phx.server      # API on :4000
cd app && pnpm install && pnpm dev            # :5173, proxies /api to :4000
```

## Checks

Run what CI runs before committing:

```sh
cd server && mix format --check-formatted && mix deps.unlock --check-unused \
  && MIX_ENV=test mix compile --warnings-as-errors && mix test
cd app && pnpm lint && pnpm test && pnpm build
```

Single test: `mix test path/to/file_test.exs:12` in `server/`, `pnpm test src/App.test.tsx -t "saves edits"` in `app/`.

Fix failing tests; never skip them.

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):

```
<type>(<scope>): <description>

<body: why the change is needed>
```

- Types: `feat`, `fix`, `docs`, `refactor`, `test`, `perf`, `build`, `ci`, `chore`, `revert`.
- Scopes: `server`, `app`, `android`, `ci`, `deps`. Omit the scope when a change spans the repo.
- Description in the imperative, lowercase, no trailing period: `feat(app): add pantry screen`.
- Breaking change: `!` after the type or scope, plus a `BREAKING CHANGE:` footer.
- The body explains why, not what the diff shows. Skip it only for trivial changes.
- One logical change per commit. Stage explicit paths, never `git add -A` or `git add .`.
- No AI or tool attribution: no `Co-Authored-By` trailers, no "Generated with" lines.

Commits before `docs: add AGENTS.md` predate this rule.

## Code

- No comments that restate the code. The why belongs in the commit message.

## Known warnings

- `phoenix_ecto` 4.7.0 prints a deprecation warning on Elixir 1.20 (`"xref: [exclude: ...]" in your mix.exs file is deprecated`). It comes from the dependency, not this code, and is fixed upstream but not yet released. Bump `phoenix_ecto` once a release after 4.7.0 ships; don't work around it.
