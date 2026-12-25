# openChef website

## Why

The only place to learn about openChef is its GitHub README, which has to introduce the app, explain self-hosting and serve contributors at once. openGym and openNutrition, the projects openChef sits beside, each have a site that shows the app first. Trying openChef takes a server, Tailscale and an Anthropic key, so people need a reason to start before they meet the instructions.

## What Changes

- A public website at `openchef.autrey.dev`: a home page, self-hosting instructions, the user guide, the changelog and a privacy page.
- Search engines may index it from the start. It says openChef is an early release.
- The self-hosting and login instructions move from the README to `docs/self-hosting.md`, and what leaves a server is written down in `docs/privacy.md`. GitHub and the website show the same files.
- Later in this change, a demo of the real app with sample data at `/demo/` (#26). The site goes live without it.

Not in this change: a blog, translations, analytics, a CMS and a brand page.

## Capabilities

### New Capabilities

- `website`: what the public site shows, where its text comes from, and what it doesn't collect.

### Modified Capabilities

None: openChef has no specs yet.

## Impact

- New `website/` folder: an Astro project with its own packages, checked in CI and by Dependabot. It is not part of the server image.
- Docs: README shortened; CONTRIBUTING, SECURITY and the user guide link to the new files.
- Deployment: a Cloudflare Worker that serves static files, connected to this repo.
- `add-hosted-sign-in` also planned to use `openchef.autrey.dev`, for its hosted server. The website keeps the address, so that change needs another one.
