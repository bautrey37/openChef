# Tasks

## 1. Data and conversion

- [ ] 1.1 Add `pantry_locations` and `pantry_items`, rename `pantries.text` to `notes` and add `legacy_text`; verify `mix ecto.migrate` and a rollback round trip in the test database
- [ ] 1.2 Convert text pantries into items and the note in the migration; verify tests for every scenario under "Converting a text pantry" in specs/pantry
- [ ] 1.3 Add item and location schemas and `OpenChef.Pantries` functions with household scope, limits and keep-other-fields changes; verify `server/test/openchef/pantries_test.exs` covers the specs/pantry and specs/pantry-locations scenarios that don't need the app
- [ ] 1.4 Reword ROADMAP's pantry principle from "plain text, no dates" to "a name is the only required field"; verify the ROADMAP diff reads that way

## 2. Pantry API

- [ ] 2.1 Add the item routes; verify controller tests for a name-only add, PATCH keeping missing keys, `null` clearing, another household's id answering 404, the 501st item and an opened date two days ahead
- [ ] 2.2 Add the location routes; verify controller tests for a duplicate name ignoring case, deletion keeping items, the 21st location and the moved date
- [ ] 2.3 Add `GET /api/pantry` and `PUT /api/pantry/notes`, and remove the text `PUT /api/pantry`; verify controller tests and that the router has no text route

## 3. Pantry updates

- [ ] 3.1 Rewrite the proposal prompt and schema to return edits, and drop edits with unknown ids or invalid fields; verify tests with a stubbed Claude for an unknown item, an unknown location, a bad date and a note that isn't about the pantry
- [ ] 3.2 Add the apply route, applying all edits in one transaction and counting skipped ones; verify tests for apply and for an item removed in the meantime
- [ ] 3.3 Time proposals on a 120-item pantry before and after the change; verify both numbers are in the PR description

## 4. Cook assistant

- [ ] 4.1 Render items, dates, frozen locations, the note and the phone's date into the cook prompt; verify `cook_controller_test.exs` checks the prompt from the "Request contents" scenario
- [ ] 4.2 Filter `uses_up` to items in Use up; verify a test where Claude names an item not in Use up
- [ ] 4.3 Update the cook prompt rules for Use up first, opened and best-by dates, Staples assumed and thawing; verify by cooking three meals: one that should use a Use up item, one with an opened item and one with a frozen item
- [ ] 4.4 Say in the user guide that item dates and locations now go to Anthropic with recipe requests and pantry notes; verify the Pantry section of `docs/user-guide.md`

## 5. App

- [ ] 5.1 Mock up the pantry list, item sheet, quick actions, locations sheet and proposed edits, with the layout and colours in design.md; verify the user approves them before 5.2 starts
- [ ] 5.2 Replace the pantry calls and types in `api.ts`; verify `api.test.ts`
- [ ] 5.3 Build the list grouped by tier, adding by name only, and the item sheet; verify tests for the "Pantry list order" and "Add an item with only a name" scenarios, and that `goBack()` closes the item sheet
- [ ] 5.4 Add Opened today and Used up with Undo; verify tests for marking opened and for undoing a removal
- [ ] 5.5 Add the locations sheet and picking an item's location; verify tests for creating, renaming and deleting a location, and that `goBack()` closes the locations sheet
- [ ] 5.6 Show Claude's edits as a list with Apply and Discard right above the "What changed" box, let the cook leave out single edits, and remove `text.ts`; verify tests for apply, leaving out an edit, discard and the skipped count
- [ ] 5.7 Move the demo page's sample pantry and fake server in `app/src/demo/` to items, locations and the new routes; verify `/demo.html` on the dev server shows the item list, and a proposal with Apply
- [ ] 5.8 Rewrite the user guide's Pantry section and the README's Pantry feature, point `app/scripts/shots.ts` at the item list and retake the screenshots with `pnpm shots`; verify the guide matches the built screens

## 6. Integration

- [ ] 6.1 Upgrade a copy of a real v0.1.3 pantry on the staging stack, install the new APK and cook one meal; verify the converted pantry and that the recipe favours its Use up items
- [ ] 6.2 Run the checks in AGENTS.md; verify they all pass

## Workflow follow-up

- Archive the change after it is merged.
- Drop `legacy_text` in a later release.
