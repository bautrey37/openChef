# Spec Delta

## Purpose

Keeps what a household has in its kitchen as items that recipes read, with a name as the only thing the cook must fill in.

## ADDED Requirements

### Requirement: Pantry items

Each household SHALL have one pantry, shared by every user of the household. An item SHALL have a name and a tier. Every other field SHALL be optional.

#### Scenario: Add an item with only a name

- **WHEN** the cook adds "chickpeas" and chooses nothing else
- **THEN** the pantry holds chickpeas in On hand, with no location and no dates

#### Scenario: Household members share the pantry

- **GIVEN** two users in the same household
- **WHEN** one of them adds an item
- **THEN** the other sees it the next time the pantry loads

#### Scenario: Another household's items are out of reach

- **WHEN** a user reads, changes or removes an item of another household
- **THEN** the server answers not found and changes nothing

### Requirement: Tiers

Every item SHALL be in exactly one tier: Staples (always in the kitchen), On hand (in the kitchen, no rush) or Use up (cook soon). A new item SHALL go to On hand unless the cook picks another tier.

#### Scenario: Move an item to Use up

- **GIVEN** spinach in On hand
- **WHEN** the cook moves it to Use up
- **THEN** the pantry lists spinach under Use up only

### Requirement: Item names

A name SHALL be trimmed, not empty and at most 80 characters. Two items SHALL be allowed to share a name, such as an opened jar and a sealed spare.

#### Scenario: Blank name

- **WHEN** the cook saves an item with a blank name
- **THEN** the item is not saved and the cook sees that the name is missing

#### Scenario: Opened jar and a spare

- **GIVEN** pesto opened on 12 December
- **WHEN** the cook adds another pesto
- **THEN** the pantry holds two pesto items, one opened and one not

### Requirement: Opened date

The cook SHALL be able to mark an item opened today with one action from the pantry list, and to set or clear an item's opened date. An opened date SHALL NOT be later than the day after the server's date.

#### Scenario: Mark opened today

- **WHEN** the cook marks pesto opened
- **THEN** pesto's opened date is the phone's current date

#### Scenario: Opened date in the future

- **WHEN** an opened date two days after the server's date is saved
- **THEN** the item is not changed and the cook sees why

### Requirement: Best-by date

The cook SHALL be able to set or clear a best-by date on any item.

#### Scenario: Set a best-by date

- **WHEN** the cook sets the chicken thighs' best-by date to 22 December
- **THEN** the item shows 22 December as its best-by date

### Requirement: Added date

The pantry SHALL record the date each item was added, without the cook entering it.

#### Scenario: Added date is recorded

- **WHEN** the cook adds spinach on 20 December
- **THEN** spinach shows 20 December as its added date

### Requirement: Used up

The cook SHALL be able to remove an item with one action from the pantry list, and to undo the removal for a few seconds afterwards.

#### Scenario: Remove an item

- **WHEN** the cook marks spinach used up
- **THEN** spinach leaves the pantry

#### Scenario: Undo a removal

- **GIVEN** the cook just marked spinach used up
- **WHEN** the cook taps Undo
- **THEN** spinach is back with all its fields as they were

### Requirement: Item changes keep other fields

A change to an item SHALL change only the fields it names. A named field that is empty SHALL be cleared, and a field the change leaves out SHALL keep its value.

#### Scenario: Rename keeps the dates

- **GIVEN** pesto opened on 12 December
- **WHEN** the cook renames it to basil pesto
- **THEN** basil pesto is still opened on 12 December

#### Scenario: Clear the opened date

- **GIVEN** pesto opened on 12 December, kept in the fridge
- **WHEN** the cook clears its opened date
- **THEN** pesto has no opened date and is still in the fridge

### Requirement: Pantry list order

The pantry list SHALL group items by tier in the order Use up, On hand, Staples, and sort each tier by name.

#### Scenario: Use up comes first

- **GIVEN** items in all three tiers
- **WHEN** the cook opens the Pantry tab
- **THEN** Use up items come first, then On hand, then Staples, each in name order

### Requirement: Pantry size limit

A pantry SHALL hold at most 500 items, because every recipe request includes the whole pantry.

#### Scenario: Item 501

- **GIVEN** a pantry with 500 items
- **WHEN** the cook adds another
- **THEN** it is not added and the cook sees the limit

### Requirement: Note

The pantry SHALL keep one free-text note of at most 4,000 characters, for swaps and anything else recipes need to know, such as "no fresh herbs this week".

#### Scenario: Save the note

- **WHEN** the cook writes "honey for sugar, not in baking" in the note and saves
- **THEN** the note reads exactly that the next time the pantry loads

### Requirement: Converting a text pantry

On upgrade, each text pantry SHALL become items and a note. Comma-separated entries under Staples and Use up SHALL become items in those tiers. Swaps, lines under no heading, entries over 80 characters and entries past the 500-item limit SHALL go into the note. The original text SHALL stay on the server, unchanged, until a later release removes it.

#### Scenario: Staples and Use up become items

- **GIVEN** the pantry text "Staples" / "rice, olive oil" / "Use up" / "spinach, half a lemon" / "Swaps" / "honey for sugar, not in baking"
- **WHEN** the server is upgraded
- **THEN** the pantry holds rice and olive oil in Staples, spinach and half a lemon in Use up, and the note holds the Swaps heading and its line

#### Scenario: Line under no heading

- **GIVEN** a pantry text whose first line, before any heading, is "no fresh herbs this week"
- **WHEN** the server is upgraded
- **THEN** that line is in the note, not an item

#### Scenario: Empty pantry

- **GIVEN** an empty pantry text
- **WHEN** the server is upgraded
- **THEN** the pantry has no items and an empty note

#### Scenario: Converted items have no dates

- **WHEN** the server converts a text pantry
- **THEN** no converted item has an opened date, a best-by date or a location, and each has the upgrade date as its added date
