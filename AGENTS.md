# AGENTS.md

openChef is a self-hosted household cooking app: a Phoenix JSON API plus a React app wrapped for Android with Capacitor.

Write the name as openChef in prose and UI, even at the start of a sentence. Code keeps `OpenChef` for Elixir modules and `openchef` for identifiers such as the OTP app, package ID, image and database.

## Layout

- `server/`: Phoenix 1.8 JSON API, PostgreSQL. Its Docker image also serves the built `app/` at `/`, so a browser works without the phone app.
- `app/`: React 19 + Vite, TypeScript; `app/android/` is the Capacitor Android project.
- `website/`: openchef.autrey.dev, a static Astro site. It publishes `docs/self-hosting.md`, `docs/user-guide.md`, `docs/privacy.md` and `CHANGELOG.md` as they are, so edit those files, not the site. Cloudflare builds and deploys it from `main` (`wrangler.jsonc`).
- `compose.dev.yaml`: dev Postgres on `127.0.0.1:5433`.
- `compose.yaml`, `server/Dockerfile` and `tailscale/serve.json`: the self-hosted server, its Postgres and a Tailscale container that serves it over HTTPS, as project `openchef-prod` so it never shares containers or volumes with the dev stack. `compose.yaml` pulls the published image, and `--build` builds it from the repo root, because it includes `app/`.
- `.github/workflows/ci.yml`: server checks, app checks, website checks and a debug APK artifact. On `main` it also pushes the server image, for amd64 and arm64, to `ghcr.io/bautrey37/openchef-server` as `latest` and the commit SHA.
- `.github/workflows/release.yml`: run by hand for each release; builds a signed APK, publishes it as release `v<version>` and tags the commit's server image `<version>`. Signing, secrets and the `CHANGELOG.md` entry: `docs/releasing.md`.
- `.github/workflows/security.yml`: daily; bumps the packages `mix hex.audit` or `pnpm audit` flags, runs the checks, then pushes the fix to `main` and starts CI.
- `openspec/`: [OpenSpec](https://github.com/Fission-AI/OpenSpec) specs (`specs/`) and planned changes (`changes/`).

## Setup

Tool versions live in `.tool-versions` and the pnpm version in `app/package.json` `packageManager`. CI reads the same files, so change versions there only. The exceptions are `server/Dockerfile`, whose `ARG`s pin Elixir, Erlang and Node again, and `website/.node-version`, which Cloudflare reads: bump them in the same commit. `website/package.json` has its own `packageManager`.

```sh
docker compose -f compose.dev.yaml up -d
cd server && mix setup && mix phx.server      # API on :4000
cd app && pnpm install && pnpm dev            # :5173, proxies /api to :4000
cd website && pnpm install && pnpm dev        # :4321
```

To see the app without the server, open `/demo.html?state=recipe` on the dev server (or `start`, `ideas`, `cook`): sample data and a fake server, left out of the build. `pnpm shots` retakes the user guide screenshots in `docs/images` from it, using your installed Chrome.

## Checks

Run what CI runs before committing:

```sh
cd server && mix format --check-formatted && mix deps.unlock --check-unused \
  && MIX_ENV=test mix compile --warnings-as-errors && mix test
cd app && pnpm lint && pnpm test && pnpm build
cd website && pnpm check && pnpm build
```

Single test: `mix test path/to/file_test.exs:12` in `server/`, `pnpm test src/App.test.tsx -t "saves edits"` in `app/`.

Fix failing tests; never skip them.

## Specs

A feature that takes more than one session is planned as an OpenSpec change in `openspec/changes/<change>/`: `proposal.md` says why, `specs/` what the app must do, `design.md` how, and `tasks.md` is the checklist. Install the CLI with `npm install -g @fission-ai/openspec`.

- To work on a change, read its proposal, design and specs, then continue from the first unticked task in `tasks.md`.
- Tick a task in the commit that finishes it, so the next session knows where to start.
- After editing a change, run `openspec validate <change> --strict`.
- Once a change is built and merged, `openspec archive <change>` merges its specs into `openspec/specs/`.

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):

```
<type>(<scope>): <description>

<body: why the change is needed>
```

- Types: `feat`, `fix`, `docs`, `refactor`, `test`, `perf`, `build`, `ci`, `chore`, `revert`.
- Scopes: `server`, `app`, `android`, `website`, `ci`, `deps`. Omit the scope when a change spans the repo.
- Description in the imperative, lowercase, no trailing period: `feat(app): add pantry screen`.
- Breaking change: `!` after the type or scope, plus a `BREAKING CHANGE:` footer.
- The body explains why, not what the diff shows. Skip it only for trivial changes.
- One logical change per commit. Stage explicit paths, never `git add -A` or `git add .`.
- No AI or tool attribution: no `Co-Authored-By` trailers, no "Generated with" lines.

Commits before `docs: add AGENTS.md` predate this rule.

## Code

- No comments that restate the code. The why belongs in the commit message.
