# Spec Delta

## Purpose

Lets a household name where its food is kept, such as three cupboards and two freezers, so items can say where they are and recipes know what is frozen.

## ADDED Requirements

### Requirement: Household locations

A household SHALL be able to create, rename and delete locations. Each location SHALL have a name of 1 to 40 characters and a kind: pantry, fridge or freezer. A new household SHALL start with no locations.

#### Scenario: Create a freezer

- **WHEN** the cook creates "Garage freezer" as a freezer
- **THEN** Garage freezer can be picked as any item's location

#### Scenario: Rename a location

- **GIVEN** chicken thighs in "Garage freezer"
- **WHEN** the cook renames it "Chest freezer"
- **THEN** the chicken thighs are in Chest freezer

### Requirement: Unique location names

Location names SHALL be unique within a household, ignoring case.

#### Scenario: Duplicate name

- **GIVEN** a location named "Tall cabinet"
- **WHEN** the cook creates another location named "tall cabinet"
- **THEN** it is not created and the cook sees that the name is taken

### Requirement: Location limit

A household SHALL have at most 20 locations.

#### Scenario: Location 21

- **GIVEN** a household with 20 locations
- **WHEN** the cook creates another
- **THEN** it is not created and the cook sees the limit

### Requirement: Item location is optional

An item SHALL be in one of its household's locations or in none.

#### Scenario: Item without a location

- **WHEN** the cook adds rice without a location
- **THEN** rice is in the pantry with no location

#### Scenario: Another household's location

- **WHEN** an item is given a location of another household
- **THEN** the item is not changed

### Requirement: Deleting a location keeps its items

Deleting a location SHALL keep its items, with no location.

#### Scenario: Delete a cupboard

- **GIVEN** rice and lentils in "Top cupboard"
- **WHEN** the cook deletes Top cupboard
- **THEN** rice and lentils stay in the pantry with no location

### Requirement: Moving records the date

The pantry SHALL record the date an item entered its current location, without the cook entering it. Adding an item with a location SHALL record the added date.

#### Scenario: Move to the freezer

- **GIVEN** chicken thighs in the fridge since 10 December
- **WHEN** the cook moves them to Garage freezer on 20 December
- **THEN** the chicken thighs show they have been in Garage freezer since 20 December

#### Scenario: Other changes keep the date

- **GIVEN** chicken thighs in Garage freezer since 20 December
- **WHEN** the cook renames them on 22 December
- **THEN** they still show Garage freezer since 20 December
