# Tasks

## 1. Sessions

- [x] 1.1 Add `expires_at` to `users_tokens`, backfilled to `inserted_at` + 7 days; verify `mix ecto.migrate` and a rollback round trip in the test database
- [x] 1.2 Make refresh extend the same token to 30 days and add `email` to token answers; verify tests for two refreshes of one token, an expired token and logout

## 2. Email sign-in on the server

- [x] 2.1 Read `EMAIL_LOGIN` and its settings in `runtime.exs`, refusing to start with both methods on or a setting missing; verify by starting a release with each wrong combination
- [x] 2.2 Add `login_codes`, deleted with its user, and the functions that create and check a code; verify tests for expiry, 5 wrong tries, reuse, a replaced code, two concurrent uses, and five real wrong tries followed by the correct code
- [x] 2.3 Add the email and send it through Swoosh after the response, Resend in production; verify with the test adapter that known addresses get one email, unknown ones none, and a lookalike address (`İ` for `i`) never receives one
- [x] 2.4 Add the request counter and `CLIENT_IP_HEADER`; verify tests for the sixth code, the 61st request and a second client
- [x] 2.5 Add the method, code and email routes and filter `code` and `email` from logs; verify controller tests for every server scenario in specs/sign-in, including the forged Tailscale header
- [x] 2.6 Add `bin/invite`, `bin/sign-out` and `bin/remove`; verify tests for all three, including removing a user who has a pending code, and by running them in a built image
- [x] 2.7 Add `first_signed_in_at` and `last_signed_in_at` to `users`, set at each sign-in, and `bin/users` to list them; verify tests for a user who never signed in, one with an unused code, two sign-ins followed by a logout, and a renewal that changes neither date, and by running it in a built image

## 3. AI allowance

- [x] 3.1 Add `ai_usage`, deleted with its household, and take one request per call in both Cook and pantry proposals, passing the scope to `Proposal.propose`; verify tests for the last request, one over, two at once, a failed call and no limit set
- [x] 3.2 Lower the Claude timeout to 110 seconds; verify a stubbed slow answer returns the `unavailable` error
- [x] 3.3 Show the daily limit message in Cook and Pantry; verify tests that the typed message, conversation and recipe stay

## 4. Login screen

- [x] 4.1 Mock up the email, code and server address steps, the phone app's first screen, the errors, the account row and the daily limit message; verify the user approves them before 4.2 starts
- [x] 4.2 Add the new calls to `api.ts`; verify `api.test.ts`, including a 404 from the method route
- [x] 4.3 Build the login steps; verify tests for the browser, a Tailscale server, an older server, a wrong code and a reload at the code step
- [x] 4.4 Build the phone app's first screen, the address step with its fixed `https://` and `.ts.net`, and the full address field; verify tests for a first start, a logout from each kind of server, an install that already has a stored address, a changed hosted address, a pasted whole address, a full address with and without `https://`, one that can't be reached and one that isn't openChef
- [x] 4.5 Show the address in the Settings account row; verify a test for each method
- [ ] 4.6 Update the user guide's Get started section and the login text in the README, with separate steps for invited testers (browser, or installing the APK past Android's warnings) and self-hosters, including where the Tailscale app shows the address; verify they match the built screens and a real phone

## 5. Hosted deployment

- [x] 5.1 Add `compose.hosted.yaml` with cloudflared, Postgres, the published image and both sign-in settings fixed under `environment`; verify with `docker compose -f compose.hosted.yaml config` that no host port is published and that an `.env` with `TRUST_TAILSCALE_IDENTITY=true` doesn't turn it on
- [ ] 5.2 Write `docs/hosting.md`: server, tunnel, Resend DNS records, `.env`, backups, updates, inviting with a message to copy, listing users, signing out and removing; verify by following it on the rented server
- [x] 5.3 Update README, SECURITY and ROADMAP so "nothing is open to the internet" describes self-hosting only; verify no other claim contradicts a hosted server
- [ ] 5.4 Add a hosted section to the user guide: what is stored, including sign-in dates, that Anthropic, Resend and Cloudflare receive data, and how to have it deleted; verify it names every service in `compose.hosted.yaml` and `runtime.exs`

## 6. Before inviting anyone

- [ ] 6.1 Set a monthly spend limit in the Claude Console; verify it shows on the limits page
- [ ] 6.2 Send codes to a Gmail, an Outlook and an iCloud address; verify all three reach the inbox
- [ ] 6.3 Restore a backup into an empty database; verify the pantry is there
- [ ] 6.4 Sign in on an iPhone and an Android phone in the browser, and on an Android phone with the APK from the release, and cook one recipe on each; verify no step needs explaining
- [ ] 6.5 Confirm the rented server refuses connections from outside on every port except SSH; verify with a port scan of that server
- [ ] 6.6 Upgrade the staging stack with Tailscale sign-in; verify an existing session still works
- [ ] 6.7 Run the checks in AGENTS.md; verify they all pass

## Workflow follow-up

- Archive the change after it is merged.
