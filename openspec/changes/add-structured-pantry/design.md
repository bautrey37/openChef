# Design: Pantry 2.0

## Context

Motivation: see proposal.md, Why.

- `pantries.text` (at most 20,000 characters, one row per household) goes into every cook turn as written.
- A pantry note sends the client's copy of the text to Claude, which returns the whole new text. The app diffs old and new text into chips (`app/src/pantry/text.ts`). Response time grows with the pantry; it has not been measured.
- `PUT /api/pantry` replaces the whole text, so two phones editing at once overwrite each other.
- Requests are scoped by `Scope.household_id`. Claude calls go through `OpenChef.AI.generate_object/3` with a JSON schema.

## Goals / Non-Goals

**Goals**

- Edits touch one item at a time, so two phones don't overwrite each other's pantry.
- Claude writes only the edits, never the whole pantry.
- Every edit, from the cook or from Claude, passes the same server validation.

**Non-Goals (left out of this MVP)**

- Quantities, levels, counts and packs.
- Barcodes, photos (#14), receipts.
- Expiry alerts, estimated shelf life, "use soon" suggestions and a "Still good" snooze.
- A Forgotten view, and grouping or filtering the list by location.
- Edits after cooking (#15) and assumed basics (#16).
- Offline edits, item history.

## Decisions

### Rows, not a document

Two tables, both scoped by household:

- `pantry_locations`: `household_id`, `name`, `kind` (`pantry`, `fridge`, `freezer`), timestamps. Unique index on `(household_id, lower(name))`.
- `pantry_items`: `household_id`, `name`, `tier` (`staple`, `on_hand`, `use_up`), `location_id` (nullable, `on_delete: :nilify_all`), `opened_on`, `best_by`, `located_on`, timestamps. `inserted_at` is the added date.

`pantries` keeps one row per household: `text` is renamed `notes`, and a new `legacy_text` keeps the text from before conversion.

Alternative: one JSON document per pantry. Rejected because per-item changes from two phones and server checks on Claude's edits are simpler with rows, and Postgres is already there.

### API

All routes are scoped to the household. An id from another household answers 404.

| Route | Does |
| --- | --- |
| `GET /api/pantry` | items, locations, notes |
| `POST /api/pantry/items` | add an item; only `name` is required |
| `PATCH /api/pantry/items/:id` | change the fields sent; a missing key keeps its value, `null` clears it |
| `DELETE /api/pantry/items/:id` | remove an item |
| `POST`, `PATCH`, `DELETE /api/pantry/locations[/:id]` | locations |
| `PUT /api/pantry/notes` | replace the note |
| `POST /api/pantry/proposals` | `{note, today}` → `{reply, edits}` |
| `POST /api/pantry/proposals/apply` | `{edits}` → `{pantry, skipped}` |

`PUT /api/pantry` with `text` is removed.

Alternative: keep one PUT for the whole pantry. Rejected because it brings back the overwrite problem and can't check items one by one.

### Proposals are edits, checked twice, stored nowhere

The proposal prompt lists items with their ids, locations with their ids, the note and `today`. Claude answers `{reply, edits}`. Each edit is `{op, item_id?, name?, tier?, location_id?, opened_on?, best_by?, notes?}`, with `op` one of `add`, `remove`, `update` or `set_notes`. The server drops edits that name unknown ids or fail the item changeset, then returns the rest with item names for display. The cook can leave out single edits, and the app sends only the ones kept. Apply validates again inside one transaction and counts edits whose item is gone as skipped.

Alternative: store proposals on the server and apply by id. Rejected because it adds state and expiry for no gain in a one-household app. A tampered edit can only do what the cook could already do through the item routes.

### Dates come from the phone

"Opened today", proposals and cook turns send the phone's local date. The server accepts dates up to one day after its own, to allow for time zones.

Alternative: a household time zone setting. Deferred; the phone already knows the date.

### Cook prompt

The pantry is rendered as one line per tier, in list order. Staples are names only. Use up and On hand items carry their added date, the opened and best-by dates when set, and "frozen since" for freezer locations. The note and today's date follow. 500 items at about 30 characters each is roughly 15,000 characters, below today's 20,000-character text cap. After a turn, `uses_up` is filtered to names (ignoring case) that are in Use up.

### Conversion in a migration, without Claude

A migration copies `text` to `legacy_text` and splits it with the same rules as `text.ts`: headings Staples, Use up and Swaps, ignoring case, with an optional "(...)" and colon; comma-separated entries. Swaps, lines under no heading, entries over 80 characters and entries past 500 go to `notes`. The down migration restores `text` from `legacy_text` and drops the new tables.

Alternative: convert with Claude. Rejected because a parser is free, deterministic and testable, and every pantry already uses the three headings the app inserts.

### Undo without server state

"Used up" hides the item and sends the DELETE after a few seconds unless the cook taps Undo.

Alternative: soft delete on the server. Rejected as more state than an MVP needs.

### App

`text.ts` and the text diff go away. The Pantry screen shows the list grouped by tier, an item sheet for edits, quick actions for Opened today, Used up and the tier, a locations sheet, and a text box for the note. The "What changed" box and dictation stay at the bottom of the screen, as in 0.1.4, with Claude's edits listed right above it. A long list of edits, such as after a big shop, scrolls, and Apply and Discard stay pinned right above the box. Colours keep the meanings they have had since 0.1.4: red marks Use up items and yellow marks Claude's proposed edits; no colour is added. The item and locations sheets close with Android's back gesture through `useBack` in `app/src/back.ts`. Layouts are mocked up and approved before UI code.

The demo page's sample pantry and fake server (`app/src/demo/`) move to items, locations and the new routes, so `pnpm shots` can retake the Pantry screenshots.

## Risks / Trade-offs

- [Claude proposes wrong ids or merges similar items] → The server checks every id, the prompt forbids merging, and the cook sees every edit before Apply.
- [Large pantries make prompts slow] → The 500-item limit. Proposal response time on a 120-item pantry is measured before and after.
- [Conversion misreads unusual text] → `legacy_text` keeps the original, the down migration restores it, and tests cover the formats `text.ts` handles.
- [A v0.1 phone app against the new server] → Marked BREAKING. The release notes say to update the server and the app together, as 0.1.2 did.
- [A server pinned with `OPENCHEF_VERSION` stays on the text API when the app updates] → The release notes say to change `OPENCHEF_VERSION` to the new release, or remove it, before updating the app.
- [More fields make the pantry heavier to keep current, and a stale list is the usual reason pantry apps fail] → A name is the only required field, there are no amounts, Used up is one tap, and notes become edits. Edits after cooking (#15) build on this to keep the list current.

## Migration Plan

1. Update the server with `docker compose pull && docker compose up -d`, after changing `OPENCHEF_VERSION` if it is set: migrations run on start and convert each pantry.
2. Install the new APK.
3. Rollback: while the new image still runs, since only it has the down migration, run `OpenChef.Release.rollback/2` to the migration before this change. Then set `OPENCHEF_VERSION` to the previous release, run `docker compose up -d` and install the previous APK. The pantry text is restored from `legacy_text`.

A later release drops `legacy_text`.

## Open Questions

- Should Staples start collapsed in the list? The mockups decide.
- Wording of each tier's one-line description in the app.
