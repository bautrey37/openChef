# Spec Delta

## Purpose

Turns what the cook writes or says about the kitchen into proposed pantry edits, which change nothing until the cook applies them.

## ADDED Requirements

### Requirement: Propose edits from a note

The server SHALL turn a note of at most 2,000 characters into proposed edits to the household's pantry and a one-sentence reply, without changing the pantry.

#### Scenario: Bought and used up

- **GIVEN** spinach in Use up
- **WHEN** the cook sends "bought eggs, used up the spinach"
- **THEN** the proposal adds eggs and removes spinach
- **AND** the pantry is unchanged until the cook applies it

#### Scenario: Note too long

- **WHEN** the cook sends a note of 2,001 characters
- **THEN** no proposal is made and the cook sees the limit

### Requirement: Kinds of edit

A proposed edit SHALL be one of: add an item, remove an item, rename an item, change its tier, move it to a location or to none, set or clear its opened date, set or clear its best-by date, or replace the note.

#### Scenario: Opened something

- **GIVEN** pesto in On hand
- **WHEN** the cook sends "opened the pesto"
- **THEN** the proposal sets pesto's opened date to the phone's current date

#### Scenario: Moved to a freezer

- **GIVEN** a freezer location "Garage freezer" and chicken thighs in the fridge
- **WHEN** the cook sends "put the chicken in the garage freezer"
- **THEN** the proposal moves the chicken thighs to Garage freezer

#### Scenario: A new swap

- **WHEN** the cook sends "we use yogurt instead of sour cream"
- **THEN** the proposal replaces the note with the old note plus that swap

### Requirement: Tier of a new item

A proposed new item SHALL go to Use up when it is fresh food that needs cooking soon, to Staples when the household always keeps it, such as oil, salt or spices, and to On hand otherwise, unless the note says where it goes.

#### Scenario: Fresh and keeping food

- **WHEN** the cook sends "bought salmon, olive oil and a jar of pesto"
- **THEN** the proposal adds salmon to Use up, olive oil to Staples and pesto to On hand

### Requirement: Partly used food stays

An item the note says was partly used SHALL stay in the pantry. An item used up or run out of SHALL be removed, in any tier.

#### Scenario: Partly used

- **GIVEN** rice in Staples
- **WHEN** the cook sends "used some of the rice"
- **THEN** the proposal has no edit for rice

#### Scenario: Ran out of a staple

- **GIVEN** olive oil in Staples
- **WHEN** the cook sends "ran out of olive oil"
- **THEN** the proposal removes olive oil

### Requirement: Edits stay valid and inside the household

Every proposed edit SHALL refer only to items and locations of the cook's household and follow the item rules. The server SHALL leave out any edit that doesn't.

#### Scenario: Unknown location

- **WHEN** Claude proposes moving an item to a location the household doesn't have
- **THEN** that edit is left out of the proposal

#### Scenario: Unknown item

- **WHEN** Claude proposes removing an item that isn't in the household's pantry
- **THEN** that edit is left out of the proposal

### Requirement: Similar items are not merged

A proposal SHALL NOT merge, rename or remove an item because another item has a similar name, such as canned and fresh tomatoes.

#### Scenario: Canned and fresh

- **GIVEN** canned tomatoes in Staples
- **WHEN** the cook sends "bought fresh tomatoes"
- **THEN** the proposal adds fresh tomatoes and leaves canned tomatoes as they are

### Requirement: Nothing to change

When the note isn't about the pantry, the proposal SHALL hold no edits and the reply SHALL say why.

#### Scenario: Not about the pantry

- **WHEN** the cook sends "what's the weather tomorrow"
- **THEN** the proposal holds no edits and the reply says the note isn't about the pantry

### Requirement: Apply or discard

The cook SHALL be able to leave out single edits before applying. Applying a proposal SHALL make every edit the cook kept in one step, and discarding it SHALL change nothing. An edit to an item that has been removed since the proposal was made SHALL be skipped, and the cook told how many edits were skipped.

#### Scenario: Apply

- **GIVEN** a proposal that adds eggs and removes spinach
- **WHEN** the cook applies it
- **THEN** the pantry holds eggs and no spinach

#### Scenario: Leave out one edit

- **GIVEN** a proposal that adds eggs and removes spinach
- **WHEN** the cook leaves out the spinach edit and applies the proposal
- **THEN** the pantry holds eggs and still holds spinach

#### Scenario: Discard

- **GIVEN** a proposal that adds eggs
- **WHEN** the cook discards it
- **THEN** the pantry is unchanged

#### Scenario: Item removed in the meantime

- **GIVEN** a proposal that opens the pesto, and another household member then removes the pesto
- **WHEN** the cook applies the proposal
- **THEN** every other edit is made and the cook sees that one edit was skipped
