# Design

## Context

See proposal.md for why, and `specs/` for the behavior.

- `autrey.dev` uses Cloudflare DNS, and its own site is a Worker with static files.
- `docs/user-guide.md`, `CHANGELOG.md` and the screenshots in `docs/images` already exist and are kept current with each release.
- `app/demo.html` runs the real app against a fake server in the browser. It builds and runs under `/demo/`, but choosing an idea opens no recipe.

## Goals / Non-Goals

**Goals:**

- One copy of every text. Editing a file in `docs/` updates GitHub and the site.
- A broken link between docs stops the build, not a reader.

**Non-Goals:**

- Documentation features such as search or versions. Four pages don't need them.

## Decisions

### Astro, in this repo

Astro builds plain HTML from the Markdown and resizes the screenshots. Living in `website/`, it reads the docs and later the demo from the same commit.

- *Hand-written HTML*, as openGym and openNutrition do: every page repeats the header and footer, and the docs would be a second copy.
- *Starlight*, Astro's documentation theme: worth it at ten or more docs pages.
- *A separate repo*: would have to fetch the docs, screenshots and demo from this one.

### Links and images are rewritten after rendering

The docs link to each other with relative paths so they work on GitHub. `website/src/lib/docs.ts` takes the rendered HTML, turns links to published files into site addresses, points the rest at GitHub, and fails the build when a target doesn't exist. Screenshots go through Astro's image service. Working on the HTML keeps it independent of Astro's Markdown processor.

### Cloudflare Workers, built by Cloudflare

Cloudflare recommends Workers over Pages for new sites, static files are free, and the custom domain in `wrangler.jsonc` creates its DNS record and certificate. Workers Builds deploys pushes to `main` and needs no Cloudflare token in GitHub.

Its build image doesn't read `.tool-versions`, so `website/.node-version` repeats the Node version, as `server/Dockerfile` does.

### The look

The app's own fonts and colours, with their meanings: teal for the main action, red for food to use up, yellow for what a message changed. The home page opens on the icon's teal, with the sample pantry note beside the recipe made from it.

## Risks / Trade-offs

- Screenshots go stale when the app changes: `pnpm shots` retakes them for the user guide and the site together.
- `CHANGELOG.md` gets its entry shortly before the release exists, so the site can name a version a few minutes early. Downloads link to the latest release, never to a file name.
- The daily security workflow doesn't cover `website/`. Its packages run only while building, and Dependabot updates them weekly.
- The structured pantry change replaces the plain-text pantry: the home page and its pantry note need new text with that release.
