# Changelog

What changed in each openChef release, newest first. Each entry is written when its release is cut; see [docs/releasing.md](docs/releasing.md).

## 0.1.4 - 2026-12-21

Update your server along with the app: the units setting needs the new server. The server now runs the published image instead of building it, so update with `git pull && docker compose pull && docker compose up -d`. To keep the server on this release, set `OPENCHEF_VERSION=0.1.4` in `.env`.

### Added

- **Swipe between recipe and chat** on a phone, or tap the button beside the message box. The first time a recipe opens, it slides a little to show the chat is there.
- **Keep** clears the yellow marks from a recipe change. **Undo** still puts the old recipe back.
- **Swipe between steps** in cook mode.
- **Back gesture** on Android goes back one screen, from cook mode or chat to the recipe and from Pantry or Settings to Cook, before leaving the app.
- **Server image for arm64,** such as a Raspberry Pi. It isn't tested yet: if you run it, open an issue to say how it went.

### Changed

- **Units** (metric or US) moved from the recipe to Settings and are saved for the household. If you had picked US, pick it again in Settings.
- **Controls in thumb reach:** Start over, cook mode's Ingredients and Previous buttons, and the pantry's "What changed" box moved to the bottom of the screen.
- **Colours** each have one meaning: sage teal for the main action, red for what needs you, yellow for what your last message changed. The app icon is sage teal too.
- **More room on a phone:** the tabs hide while you type, the tab bar is shorter, the start screen header is gone, and suggestion chips show only in the chat.
- **Ingredient groups** are named only when a recipe has more than one.

### Fixed

- A change that only removed an ingredient group showed "Recipe unchanged" and kept the old recipe.
- **Android:** pressing a button showed a blue rectangle past its rounded corners, and holding one opened the Copy menu.
- **Server:** dependencies updated for security fixes.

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
