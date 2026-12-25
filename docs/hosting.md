# Hosting openChef for other people

How to run a server that invited people sign in to with their email address. To run one for your own household, use [Self-hosting](../README.md#self-hosting) instead: it needs no domain, no email service and no public address.

The server sits behind [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/), so it opens no port. Only people you add can sign in, with a 6-digit code sent to their address.

The examples use `openchef-app.autrey.dev` for the server and `openchef.autrey.dev` for sending email. Put your own names in their place.

## What you need

- A server with Docker, amd64 or arm64.
- A domain whose DNS is on Cloudflare.
- A [Resend](https://resend.com) account, for the emails with codes. The free plan allows 100 a day.
- An Anthropic API key. Set a monthly spend limit in the Claude Console: `AI_DAILY_LIMIT` caps how many requests a household makes, not what they cost.

## 1. Email

1. In Resend, open **Domains** and add the name to send from, such as `openchef.autrey.dev`.
2. Add the records Resend shows, with **Sign in to Cloudflare** or by hand: an MX and a TXT record at `send`, and a TXT record at `resend._domainkey`, all below the name you added. They don't get in the way of a website at that name.
3. Once the domain is verified, add a TXT record at `_dmarc` below the same name: `v=DMARC1; p=none;`.
4. Create an API key that can only send email.

## 2. Tunnel

1. In the Cloudflare dashboard, open **Networking** → **Tunnels** and select **Create a tunnel**.
2. Name it. From the install command it shows, copy only the token, the long text at the end. Don't run the command: the token goes in `.env`.
3. On the tunnel's **Routes** tab, select **Add route** → **Published application**. Enter the subdomain and domain, and `http://localhost:4000` as the **Service URL**.

Keep the name one level under your domain, like `openchef-app.autrey.dev`. Cloudflare's free certificate doesn't cover `app.openchef.autrey.dev`.

## 3. Server

Block every incoming port except SSH in your provider's firewall. The tunnel only makes outgoing connections.

```bash
git clone https://github.com/bautrey37/openChef
cd openChef
cat > .env <<EOF
COMPOSE_FILE=compose.hosted.yaml
TUNNEL_TOKEN=...
PHX_HOST=openchef-app.autrey.dev
RESEND_API_KEY=re_...
MAIL_FROM="openChef <login@openchef.autrey.dev>"
ANTHROPIC_API_KEY=sk-ant-...
AI_DAILY_LIMIT=30
POSTGRES_PASSWORD=$(openssl rand -hex 32)
SECRET_KEY_BASE=$(openssl rand -hex 48)
EOF
chmod 600 .env
docker compose up -d
```

`COMPOSE_FILE` makes every `docker compose` command in this folder use the hosted setup. `compose.yaml` is for Tailscale only.

`AI_DAILY_LIMIT` is how many Cook messages and pantry updates each household can send per day (UTC). `OPENCHEF_AI_MODEL` and `OPENCHEF_VERSION` work as in [Self-hosting](../README.md#self-hosting).

Check it from another computer:

```bash
curl https://openchef-app.autrey.dev/api/session/method
```

It answers `{"method":"email"}`.

## Invite someone

```bash
docker compose exec server bin/invite ana@example.com
```

This adds them and prints the address to pass on. The server sends them nothing, so write to them yourself:

> I've added you to openChef, an app that suggests recipes from what's in your kitchen.
>
> Open https://openchef-app.autrey.dev and enter this email address: ana@example.com. You'll get an email with a 6-digit code to type in. There's no password.
>
> On Android you can install the app instead: https://github.com/bautrey37/openChef/releases/latest
>
> How it works, and what it stores about you: https://github.com/bautrey37/openChef/blob/main/docs/user-guide.md

The Android app signs in to `openchef-app.autrey.dev`. For a server at another address, people tap **Connect to my server** → **Not on Tailscale?** and enter it.

## Manage people

| Command | What it does |
| --- | --- |
| `docker compose exec server bin/users` | Lists everyone, with when they were added and first and last signed in. Someone who hasn't used their invite shows "not signed in yet". |
| `docker compose exec server bin/sign-out ana@example.com` | Signs them out everywhere, such as after a lost phone. Their data stays. |
| `docker compose exec server bin/remove ana@example.com` | Removes them and their household's data, unless someone else is in that household. There is no undo. |

Backups still hold a removed person's data until they expire.

## Back up

Run this every day from another computer, so that losing the server doesn't lose the backups:

```bash
mkdir -p ~/openchef-backups && cd ~/openchef-backups
f=openchef-$(date +%F).dump
ssh <server> 'cd openChef && docker compose exec -T db pg_dump -U postgres -Fc openchef' > "$f.part" \
  && mv "$f.part" "$f" \
  && find . -name 'openchef-*.dump' -mtime +30 -delete
```

It keeps 30 days, and deletes old backups only after a new one worked. The user guide tells people their data is gone from backups after 30 days, so change both together.

Keep a copy of `.env` somewhere safe too, such as a password manager.

To restore into an empty database on a new server, start only the database, load the backup, then start the rest:

```bash
docker compose up -d --wait db
docker compose exec -T db pg_restore -U postgres -d openchef --exit-on-error < openchef-2026-12-25.dump
docker compose up -d
```

Try this once before you invite anyone.

## Update

```bash
git pull && docker compose pull && docker compose up -d
```

Migrations run at every start. Take a backup first.

## When something is wrong

- **Server won't start:** `docker compose logs server` names the setting that is missing or wrong.
- **Nothing at the address:** `docker compose logs cloudflared` shows whether the tunnel connected.
- **No code arrives:** check that `bin/users` lists the address, then look for the email in Resend's log. The app never says whether an address was invited, so a typing mistake looks the same as a lost email.
- **"Too many tries":** an address can ask for 5 codes an hour. Restarting the server resets the count.
