# AGENTS.md

OpenChef is a self-hosted household cooking app: a Phoenix JSON API plus a React app wrapped for Android with Capacitor.

## Layout

- `server/`: Phoenix 1.8 JSON API (no HTML, no assets), PostgreSQL.
- `app/`: React 19 + Vite, TypeScript; `app/android/` is the Capacitor Android project.
- `compose.dev.yaml`: dev Postgres on `127.0.0.1:5433` (5432 is left free for a local Postgres).
- `.github/workflows/ci.yml`: server checks, app checks and a debug APK artifact.

## Setup

Tool versions live in `.tool-versions` (asdf) and pnpm in `app/package.json` `packageManager` (corepack). CI reads the same files, so change versions there only.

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

- Server data access takes an `OpenChef.Accounts.Scope` as the first argument and filters by `household_id`; never query household data without it.
- The server address is entered in the app at login, so no hostname (tailnet or otherwise) belongs in the repo or CI.
- The app calls the API through Capacitor's native HTTP, so the server has no CORS config.
- Secrets never go in the repo; a gitleaks pre-commit hook checks every commit.
- No comments that restate the code. The why belongs in the commit message.

## Known warnings

- `phoenix_ecto` 4.7.0 prints a deprecation warning on Elixir 1.20 (`"xref: [exclude: ...]" in your mix.exs file is deprecated`). It comes from the dependency, not this code, and is fixed upstream but not yet released. Bump `phoenix_ecto` once a release after 4.7.0 ships; don't work around it.
