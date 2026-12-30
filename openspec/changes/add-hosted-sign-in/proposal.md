# Hosted sign-in

## Why

openChef can only be reached over Tailscale, so people who aren't technical can't try it. A hosted server they sign in to with their email address lets them test it, and is the first step toward hosted openChef.

## What Changes

- A server can use email sign-in instead of Tailscale: type your email address, receive a 6-digit code, enter it. Only addresses the operator has added get a code. There are no passwords.
- The operator adds people, ends their sessions and removes them with one command each, and can list who has signed in and who hasn't. Each person gets their own household.
- Sessions last 30 days from the last use instead of 7, and renewing one keeps the same token, so a dropped connection no longer logs anyone out.
- The operator can limit how many AI requests each household makes per day.
- The login screen follows the server: in a browser it asks only for what that server needs, and never for a server address.
- The phone app opens on email sign-in to the hosted server, so testers can install the APK from the releases. Connecting to your own server sits beside it as an equal choice, asks only for the part of the Tailscale address that differs, and the app opens on that server from then on.
- A Compose file runs a hosted server behind Cloudflare Tunnel, first at `openchef-app.autrey.dev`.

Self-hosting over Tailscale works as before, with no new settings to fill in.

Not in this change: open sign-up, payments, passwords, passkeys, "Sign in with Google", several people in one household, app stores, and deleting your own account in the app.

## Capabilities

### New Capabilities

- `sign-in`: how a person proves who they are, who is let in, and how long they stay signed in.
- `ai-allowance`: the daily limit on AI requests per household.

### Modified Capabilities

None: openChef has no specs yet.

## Impact

- Server: a table for sign-in codes, a table for daily AI use, sign-in dates on users, an expiry on session tokens, new session routes, outgoing email through Resend, and new environment variables.
- App: the login screen, the hosted server's address built into the phone app, the account row in Settings, and the message when the daily limit is reached.
- Deployment: `compose.hosted.yaml`, a rented server, a Cloudflare tunnel and a Resend account. The published server image is reused.
- Docs: README, SECURITY, ROADMAP ("nothing is open to the internet" becomes true of self-hosting only) and the user guide, including what the hosted server stores and who receives it.
- `add-structured-pantry` also changes the pantry proposal route. Whichever lands second keeps the daily limit on it.
