# Design

## Context

See proposal.md for why, and `specs/` for the behavior.

- Users are stored by email with a household each. `Accounts.register_user/1` creates both, and only the operator can call it. The Tailscale login is matched against that email.
- Session tokens are random, stored as SHA-256, and expire 7 days after creation. The app refreshes at every start, which deletes the old token and creates a new one. If that answer is lost, the app holds a dead token.
- Pantry and settings queries already go through the caller's household. `Proposal.propose/1` calls Claude without knowing the household.
- The server listens on loopback and trusts `tailscale serve` in front. The public image contains the web app.
- autrey.dev uses Cloudflare DNS, with a wildcard record that already answers for every name directly under it. `openchef.autrey.dev` will be openChef's website, so the hosted server needs its own name.

## Goals / Non-Goals

**Goals:**

- One mechanism covers first sign-in, a new phone and a lost session.
- No change for a self-hosted server that is already running.
- Moving to another domain later is a configuration change and an app release.

**Non-Goals:**

- More than one server process: request limits may live in memory.
- Offering both sign-in methods on one server.

## Decisions

### An emailed code

openGym uses passkeys, with an optional password, and avoids email because self-hosters rarely have a mail server. A hosted server can have one. A code needs no recovery flow, works in the phone app's WebView, where openGym needs a separate pairing flow, and adds no secret for people to remember.

- *Passwords*: need hashing, a policy and a reset, and the reset needs email anyway.
- *Passkeys*: a good later addition, but losing the device still needs another way in.
- *Sign-in links*: open in the mail app's own browser instead of where the person started, and mail scanners can use them up.
- *Invite links without email*: smaller, but every lost session needs a new link from the operator.

### Code storage

`login_codes` has one row per user: code hash, wrong tries, expiry. A new code replaces the row. Six digits can be guessed from a plain hash, so the hash is an HMAC keyed from `SECRET_KEY_BASE`; a leaked database alone reveals no code. Checking locks the row, counts the try and deletes the row on success, all in one transaction, so a code works once.

A wrong try must commit. `Repo.transact` rolls back when its function returns `{:error, _}`, which would undo the count, so the function returns `{:ok, :wrong_code}` and the caller turns that into a 401.

`login_codes` references its user, and `ai_usage` its household, with `on_delete: :delete_all`, so `bin/remove` can delete both.

With 5 tries per code and 5 codes per hour, an attacker gets at most 25 guesses in a million per hour at one account.

The code always goes to the stored `user.email`, never to the address in the request. `citext` compares with `lower()`, which turns `İ` into `i`, so a lookalike domain can match a user while its mail goes to someone else.

The email is sent from a supervised task after the response, so timing doesn't show whether the address is known. A failed send is logged without the address or code. `code` and `email` are added to Phoenix's filtered log parameters.

### Request limits in memory

One process keeps the times of recent requests per address and per client, so a limit holds for any 60 minutes; a counter per clock hour would let twice as many through around the turn of the hour. It resets on restart, which the 5-tries rule in the database survives. The client is identified by the header named in `CLIENT_IP_HEADER` (`cf-connecting-ip` when hosted), and by the socket address when that is unset. IPv6 addresses count per /64, which one customer usually holds whole. All spellings of an address that match one user share its limit. Unknown addresses count the same as known ones.

A stranger who knows a tester's address can use up its 5 codes an hour and block sign-in for that hour. Existing sessions are unaffected. Accepted for an invite-only test.

### Renewing extends the token

`users_tokens` gets `expires_at`, set to 30 days ahead at creation and at each refresh; existing rows get `inserted_at` + 7 days. `POST /api/session/refresh` keeps its shape and returns the same token, so installed apps keep working.

Rotation made a copied token die at the owner's next app start. Without it, a copied token works for as long as its holder keeps renewing it, and the owner's logout ends only the owner's own token. `bin/sign-out` is the way to end it. Rotation without a grace period logs people out on bad connections, and a grace period adds state for little gain here.

### API

| Route | Session | Answer |
| --- | --- | --- |
| `GET /api/session/method` | no | `{"method": "email"}` or `{"method": "tailscale"}` |
| `POST /api/session/code` `{email}` | no | 202 always, or 429 |
| `POST /api/session/email` `{email, code}` | no | 201 with the token, 401 or 429 |
| `POST /api/session/tailscale` | no | unchanged |

Token answers gain `email`. After an email sign-in the app stores it beside the token, and Settings shows it. The email routes answer 404 on a Tailscale server.

### Daily allowance

`ai_usage` has one row per household and UTC day. A request takes one with a single conditional upsert before calling Claude, and gives it back when the answer is `unavailable` or `not_configured`. This sits in one function that both `Cook` and `Proposal` call with the scope, so no AI call can skip it. `AI_DAILY_LIMIT` unset means no limit.

The limit caps requests, not money. A monthly spend limit in the Claude Console is the backstop.

### Configuration

| Variable | Hosted | Meaning |
| --- | --- | --- |
| `EMAIL_LOGIN` | `true` | email sign-in; requires the next three |
| `RESEND_API_KEY` | set | sends the codes |
| `MAIL_FROM` | `openChef <login@openchef.autrey.dev>` | sender |
| `SECRET_KEY_BASE` | set | required here, still optional for Tailscale |
| `CLIENT_IP_HEADER` | `cf-connecting-ip` | who a request comes from |
| `AI_DAILY_LIMIT` | `30` | requests per household per day |

Dev uses email sign-in when `EMAIL_LOGIN=true` is set, and shows the emails at `/dev/mailbox`.

### The hosted address

The hosted server is at `openchef-app.autrey.dev`; `openchef.autrey.dev` is the website. A separate name also keeps the app's stored session away from anything the website runs.

- *`app.openchef.autrey.dev`*: reads better, but Cloudflare's free certificate covers only one level under `autrey.dev`.

Codes still come from `login@openchef.autrey.dev`. Resend's records sit on names below it, so the website can use the name itself.

### Email through Resend

Swoosh, already a dependency, has adapters for both candidates. Resend's free plan allows 100 emails a day. Cloudflare's own email service needs a paid Workers plan to write to people who aren't verified on the account. Only DNS records for the sending subdomain are added, so mail for autrey.dev is unaffected.

### A rented server behind Cloudflare Tunnel

`compose.hosted.yaml` mirrors `compose.yaml` with `cloudflared` in place of `tailscale`: the server shares its network, listens on 127.0.0.1, and no port is opened on the host. TLS and certificates are Cloudflare's. It is a separate Compose project with its own database.

The file sets `EMAIL_LOGIN: "true"` and `TRUST_TAILSCALE_IDENTITY: "false"` under `environment`, which overrides `.env`. Otherwise an `.env` copied from a self-hosted server could turn on Tailscale trust alone, and a forged header would sign in as anyone.

- *Caddy on open ports*: Cloudflare would not see the traffic, but there are ports, certificates and a firewall to look after.
- *Tailscale Funnel on the NAS*: no server to rent, but it exposes a home server and keeps other people's data there.

Cloudflare ends a request with no answer after 125 seconds, so the Claude timeout drops from 180 to 110 seconds and the app gets a proper error.

### Login screen

`LoginScreen` asks for the method first. In a browser: email, then code. In the phone app: two cards of equal weight, email for the hosted server and connecting to your own, which asks for the address, then shows the same steps or goes straight in with Tailscale. A 404 from the method route means an older server, so Tailscale; if that route answers 404 too, there is no openChef server there.

The address step shows `https://` and `.ts.net` as fixed text around one field that starts as `openchef.`, so most people type only their tailnet's name. The server's name stays editable because `hostname` in `compose.yaml` can be changed. A pasted address loses its fixed parts. "Not on Tailscale?" switches to a field for the full address, which gets `https://` when no scheme is typed; self-hosted email sign-in and development need it. A stored address that isn't `https://….ts.net` opens in that field.

The code field is a single input with `autocomplete="one-time-code"` and a numeric keyboard, and submits at the sixth digit. The pending address is kept in `sessionStorage`, because phones often reload a tab after a visit to the mail app.

Mockups are approved before this is built.

### The hosted server in the phone app

Android testers can install the APK from the public releases, so the app needs the hosted address, `https://openchef-app.autrey.dev`: a constant in the app. The browser stays the quickest way to try openChef, and the only one on an iPhone.

The app stores that it uses the hosted server, not the address. A release with a new address then moves everyone who installs it, and their token still works, because the database is the same. Browsers keep storage per address, so those users sign in again.

After signing in to another server the app stores that address, as today, and opens on it after a logout. A self-hoster meets the hosted screen once. Installed apps already have a stored address and see no change.

The app contacts the hosted server only when someone asks for a code, so self-hosters never send it anything.

### Operator commands

`bin/invite <email>`, `bin/users`, `bin/sign-out <email>` and `bin/remove <email>` are release scripts beside `bin/migrate`. `invite` prints the address to share and sends nothing: the operator writes to the person. `sign-out` deletes the person's session tokens and any unused code, and keeps their data.

`bin/users` prints one line per user, newest first. The date added is the existing `users.inserted_at`. `users` gains `first_signed_in_at` and `last_signed_in_at`, set in the transaction that creates the session, for both sign-in methods. Session tokens can't answer this, because logging out deletes them. Users of an existing self-hosted server show "not signed in yet" until their next sign-in.

- *Date of last use*: shows who is still active, but needs a write on each renewal, and the question here is who has accepted an invite.

## Risks / Trade-offs

- [Codes land in spam] → SPF, DKIM and DMARC for the sending subdomain; test with Gmail, Outlook and iCloud before inviting anyone.
- [Safari can clear a site's stored data after 7 days of use without a visit, which signs iPhone testers out] → signing in again takes one code. Move the browser token to an HttpOnly cookie if testers complain.
- [Tailscale trust turned on by mistake on a public server would let anyone in as anyone] → the server refuses to start with both methods on, and the hosted Compose file sets both explicitly.
- [Cloudflare can read traffic to the hosted server] → stated in the user guide.
- [Other people's data can be lost] → daily backups off the server, and one tested restore before inviting anyone.
- [Changing domain signs browser users out] → they sign in again with a code. The old address redirects page visits but keeps answering `/api`, because phones that haven't updated still call it.
- [Anyone can download the APK, whose first screen is invite-only] → the screen says so and gives connecting to your own server equal weight.

## Migration Plan

1. Merge to `main`, which publishes the server image. Self-hosted servers migrate on start and keep Tailscale sign-in; current sessions stay valid.
2. Set up Resend, the rented server and the tunnel, then start `compose.hosted.yaml`.
3. Invite yourself and release the app. Not earlier: its first screen needs the hosted server.
4. Run the checks in tasks.md section 6, then invite testers.

Rollback: an older image ignores the new tables and column. The migrations are reversible.

## Open Questions

- Which provider and region to rent from. Any small server with Docker works.
- The final domain. It changes `PHX_HOST`, `MAIL_FROM`, the tunnel hostname, DNS records and the address in the app, which needs a release.
