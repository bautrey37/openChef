# Pantry 2.0: structured pantry

## Why

The pantry is one block of text. The app can't tell what is open, where it is kept or how long it has been there. Food you have but don't need to rush has no part to go in. Items fix that, as long as a name stays the only thing the cook must fill in: an easy pantry is the claim openChef's pitch rests on.

## What Changes

- The pantry becomes a list of items. Each has a name and a tier, and can have a location, an opened date and a best-by date. The added date and the date an item moved are recorded on their own.
- A third tier, **On hand**, joins Staples and Use up: in the kitchen, use it if it fits, no rush.
- A household names its own locations, each a pantry, fridge or freezer, such as three cupboards and two freezers. Locations are optional.
- One action marks an item opened today, and one removes it as used up.
- Swaps and other free text stay as one note that recipes read as written.
- Pantry notes such as "bought eggs, opened the pesto" become proposed edits to single items (add, remove, rename, change tier, move, set or clear dates). The cook applies or discards them, as today, and can leave out single edits first.
- Recipes read the items: Use up first, then food opened longest or near its best-by date. Frozen food needs thawing time.
- Existing pantries are converted on upgrade: Staples and Use up entries become items, and Swaps and any other lines become the note.
- **BREAKING**: the text pantry API (`PUT /api/pantry` with `text`, and proposals that return a whole text) is replaced. The server and the phone app must be updated together.

## Capabilities

### New Capabilities

- `pantry`: items, tiers, dates, the note, and conversion of text pantries.
- `pantry-locations`: a household's storage locations and moving items between them.
- `pantry-updates`: a note turned into proposed item edits that the cook applies or discards.
- `cook-assistant`: how ideas and recipes read the pantry. This change specifies only that part of the Cook tab.

### Modified Capabilities

None: openChef has no specs yet.

## Impact

- Server: new tables for items and locations, the pantry text kept as the note, a new pantry API, new proposal and cook prompts.
- App: the Pantry screen is rebuilt around the item list, and the demo page moves to items.
- Docs: the user guide's Pantry section and screenshots, the README features, ROADMAP's plain-text principle, and the user guide's note on what goes to Anthropic (dates and locations now do).
- Issues: #15 (edits after cooking) builds on the item edits added here. #14 (photo) and #16 (assumed basics) are not part of this change.
