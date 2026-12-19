# Spec Delta

## Purpose

The Cook tab's chat suggests dishes, writes recipes from the household's pantry and helps while cooking. This spec covers how it reads the pantry.

## ADDED Requirements

### Requirement: Recipe requests include the pantry

Every cook turn SHALL send Claude the pantry's items by tier, the note, and the phone's current date. For each Use up and On hand item it SHALL also send the added date, the opened and best-by dates when set, and "frozen" with the date it went in when its location is a freezer.

#### Scenario: Request contents

- **GIVEN** spinach in Use up added on 15 December, pesto in On hand opened on 12 December, chicken thighs in a freezer since 2 December, and rice in Staples
- **WHEN** the cook sends a message on 20 December
- **THEN** the request names all four items in their tiers, with spinach's added date, pesto's opened date, the chicken's frozen date and the date 20 December

### Requirement: Use up first

Ideas and recipes SHALL favour Use up items first, then items opened longest or nearest to or past their best-by date.

#### Scenario: Ideas start from Use up

- **GIVEN** spinach in Use up and lentils in On hand
- **WHEN** the cook asks what to cook tonight
- **THEN** the first idea uses the spinach

### Requirement: Staples assumed, On hand available

Recipes SHALL treat Staples as present without asking, and On hand items as available without favouring them.

#### Scenario: Staple not called missing

- **GIVEN** olive oil in Staples
- **WHEN** a recipe needs olive oil
- **THEN** the reply doesn't name olive oil as something to buy

### Requirement: Frozen food needs thawing

A recipe that uses an item in a freezer location SHALL say it needs thawing first, and ideas SHALL favour other items when the cook wants something quick.

#### Scenario: Frozen chicken

- **GIVEN** chicken thighs in a freezer location
- **WHEN** a recipe uses the chicken thighs
- **THEN** the recipe says to thaw them first

### Requirement: Uses up lists only Use up items

A recipe's list of the Use up items it uses SHALL name only items that are in Use up when the turn is taken.

#### Scenario: Item not in Use up

- **GIVEN** spinach is the only Use up item
- **WHEN** Claude's recipe says it uses up spinach and kale
- **THEN** the recipe the app receives says it uses up spinach only
