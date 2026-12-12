# Changelog

What changed in each openChef release, newest first. Each entry is written when its release is cut; see [docs/releasing.md](docs/releasing.md).

## 0.1.3 - 2026-12-12

### Fixed

- **App icon:** the openChef pot replaces the placeholder icon, and the launch screen shows it too.

## 0.1.2 - 2026-12-11

Update your server along with the app: pantry notes need the new server. Run `git pull`, then `docker compose up -d --build`.

### Added

- **Pantry notes:** write or dictate what changed, such as "bought eggs, used up the spinach", and Claude proposes the edits. Nothing changes until you tap **Apply**.
- **Dictation** in the pantry and chat boxes, using your phone's or browser's speech recognition. Not available in Firefox.

### Changed

- **Thinking indicator** now pulses, so a long answer doesn't look stuck.

### Fixed

- **Server:** Erlang/OTP and several dependencies updated for security fixes.

## 0.1.1 - 2026-12-09

### Changed

- **Android app** now needs Android 8.0 or newer. It's built on Capacitor 9, which also hardens how the app serves its own files and network requests.

## 0.1.0 - 2026-12-08

### Added

- **Pantry:** one plain-text block in three parts: staples, use up and swaps.
- **Settings:** household size and kitchen equipment, which every recipe takes into account.
- **Recipes:** "What can I cook?" gives three ideas from your pantry, then the full recipe for the one you pick, with adjustable servings.
- **Cook view:** the recipe stays pinned while you tick off steps, and you come back to the same step after leaving it.
- **Android app,** signed with a fixed key so later releases install over it. Or open your server's address in a browser.
- **Self-hosting** with Docker Compose, reachable only over Tailscale. There are no passwords: only the Tailscale logins you add get in.
