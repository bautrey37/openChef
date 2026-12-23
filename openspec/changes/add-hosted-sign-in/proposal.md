# Hosted sign-in

## Why

openChef can only be reached over Tailscale, so people who aren't technical can't try it. A hosted server they sign in to with their email address lets them test it, and is the first step toward hosted openChef.

## What Changes

- A server can use email sign-in instead of Tailscale: type your email address, receive a 6-digit code, enter it. Only addresses the operator has added get a code. There are no passwords.
- The operator adds people, ends their sessions and removes them with one command each. Each person gets their own household.
- Sessions last 60 days from the last use instead of 7, and renewing one keeps the same token, so a dropped connection no longer logs anyone out.
- The operator can limit how many AI requests each household makes per day.
- The login screen follows the server: in a browser it asks only for what that server needs, and never for a server address.
- A Compose file runs a hosted server behind Cloudflare Tunnel, first at `openchef.autrey.dev`.

Self-hosting over Tailscale works as before, with no new settings to fill in.

Not in this change: open sign-up, payments, passwords, passkeys, "Sign in with Google", several people in one household, the phone app pointing at the hosted server by default, app stores, and deleting your own account in the app.

## Capabilities

### New Capabilities

- `sign-in`: how a person proves who they are, who is let in, and how long they stay signed in.
- `ai-allowance`: the daily limit on AI requests per household.

### Modified Capabilities

None: openChef has no specs yet.

## Impact

- Server: a table for sign-in codes, a table for daily AI use, an expiry on session tokens, new session routes, outgoing email through Resend, and new environment variables.
- App: the login screen, the account row in Settings, and the message when the daily limit is reached.
- Deployment: `compose.hosted.yaml`, a rented server, a Cloudflare tunnel and a Resend account. The published server image is reused.
- Docs: README, SECURITY, ROADMAP ("nothing is open to the internet" becomes true of self-hosting only) and the user guide, including what the hosted server stores and who receives it.
- `add-structured-pantry` also changes the pantry proposal route. Whichever lands second keeps the daily limit on it.
