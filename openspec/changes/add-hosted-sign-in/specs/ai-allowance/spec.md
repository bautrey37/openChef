# Spec Delta

## Purpose

Caps what one household can spend on the operator's AI key each day, so a server can be shared with other people.

## ADDED Requirements

### Requirement: Daily limit per household
An operator SHALL be able to set how many AI requests a household makes per day (UTC). Cook messages and pantry updates SHALL count toward the same limit. With no limit set, requests are not limited.

#### Scenario: Under the limit
- **WHEN** a household with a limit of 30 sends its 30th request of the day
- **THEN** it is answered as usual

#### Scenario: Limit reached
- **WHEN** the same household sends a 31st request that day
- **THEN** the server answers 429 with the AI problem `daily_limit`, and nothing is sent to the AI

#### Scenario: Another household
- **WHEN** one household has reached its limit
- **THEN** other households are unaffected

#### Scenario: Requests sent together
- **WHEN** a household with one request left sends two at once
- **THEN** exactly one goes to the AI

#### Scenario: Self-hosted server
- **WHEN** no limit is set
- **THEN** no request is refused for reaching a limit

### Requirement: Failed requests don't count
A request that the AI service could not answer SHALL NOT use up the allowance.

#### Scenario: AI service down
- **WHEN** a request fails because the AI service is unavailable or not configured
- **THEN** the household's remaining requests are the same as before it

### Requirement: The app says when the limit is reached
The app SHALL tell the user that today's limit is reached, and SHALL keep the open recipe, the conversation and the message they typed.

#### Scenario: Limit reached while cooking
- **WHEN** a user sends a message after the limit is reached
- **THEN** the app says today's limit is reached, and the open recipe and cook view still work
