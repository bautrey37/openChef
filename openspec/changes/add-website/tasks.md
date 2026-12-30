# Tasks

## 1. Docs

- [x] 1.1 Move self-hosting and login from the README to `docs/self-hosting.md`, and update the links in CONTRIBUTING, SECURITY and the user guide; verify no link points at a removed section
- [x] 1.2 Write `docs/privacy.md` and correct the README's "only outside call"; verify each claim against the code that makes the request

## 2. Site

- [x] 2.1 Set up Astro in `website/` and publish the four files with rewritten links and resized screenshots; verify a link to a missing file fails the build
- [x] 2.2 Build the home page, page header, footer and 404 page; verify at phone and desktop width, in light and dark mode, and without JavaScript
- [x] 2.3 Add descriptions, the preview image, `robots.txt` and the sitemap; verify every internal link and anchor resolves in the built site and no page requests another host
- [x] 2.4 Add the CI job, Dependabot entry and AGENTS.md notes; verify the job's commands pass locally
- [x] 2.5 Add the questions and answers to the home page; verify each answer against the code, docs and roadmap, and that they open by keyboard and without JavaScript

## 3. Go live

- [x] 3.1 Add `wrangler.jsonc` with the custom domain; verify with `wrangler deploy --dry-run`
- [ ] 3.2 Connect the repo in Cloudflare Workers Builds as `openchef-website`, with root directory `website`, build command `pnpm build` and deploy command `npx wrangler deploy`; verify a push to `main` deploys and `https://openchef.autrey.dev` answers
- [ ] 3.3 Check the live site for injected scripts and cookies, since Cloudflare can add its own analytics; verify pages match the build
- [ ] 3.4 Link the site from the GitHub repo and from autrey.dev; verify both links

## 4. Demo

- [ ] 4.1 Write a recipe for each idea and prepared answers for the suggested messages; verify tests that every idea opens its recipe and an unknown message gets the demo answer
- [ ] 4.2 Build the demo into `/demo/` with a visible note that it is a demo; verify it runs in the built site and requests no other host
- [ ] 4.3 Link it from the home page and close #26; verify the link on a phone

## Workflow follow-up

- Archive the change after the demo is live.
