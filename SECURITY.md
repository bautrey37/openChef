# Security policy

## Report a vulnerability

Report it privately: open the **Security** tab and choose **Report a vulnerability**. Don't open a public issue.

Say what you found, how to reproduce it and what it lets someone do. openChef has one maintainer and no bounty, so expect a reply within days, not hours.

## Supported versions

Only the newest code on `main` gets fixes: the `latest` server image and the next release. Older releases don't get patches, so update before you report.

## What counts

A self-hosted server logs in whoever the `Tailscale-User-Login` header names, so it must be reachable only through `tailscale serve`, as [Self-hosting](README.md#self-hosting) sets it up. A server with email sign-in ignores that header and is meant to be public, through Cloudflare Tunnel as [Hosting](docs/hosting.md) sets it up. These are vulnerabilities:

- Reaching the server, or forging that header, in the documented setup.
- Using the API without a valid token, or reading another household's data.
- Signing in by email without the code, getting past the limits on codes and guesses, or finding out whether an address was invited.
- Anything that leaks secrets, tokens or the release signing key.

A setup that exposes port 4000 directly is a misconfiguration, not a vulnerability.
