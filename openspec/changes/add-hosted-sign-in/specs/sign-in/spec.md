# Spec Delta

## Purpose

Lets the people an operator has added, and nobody else, sign in to an openChef server and stay signed in, either with an emailed code or with their Tailscale identity.

## ADDED Requirements

### Requirement: One sign-in method per server
A server SHALL use either email sign-in or Tailscale sign-in, and SHALL refuse to start when both are turned on. The method that is off SHALL NOT sign anyone in.

#### Scenario: Both turned on
- **WHEN** a server is configured with email sign-in and Tailscale sign-in
- **THEN** it stops at startup with a message naming both settings

#### Scenario: Forged Tailscale header on a hosted server
- **WHEN** a request to a server with email sign-in carries a Tailscale login header naming a known user
- **THEN** the server answers 401 and creates no session

#### Scenario: Incomplete email settings
- **WHEN** email sign-in is on but the mail key, sender address or signing secret is missing
- **THEN** the server stops at startup with a message naming the missing setting

### Requirement: The server says which method it uses
A server SHALL tell anyone who asks, without a session, which sign-in method it uses.

#### Scenario: App asks before login
- **WHEN** a signed-out app asks a server for its sign-in method
- **THEN** the server answers `email` or `tailscale`, and nothing about its users

### Requirement: Request a sign-in code
A server with email sign-in SHALL email a 6-digit code to an address that belongs to a user. The email SHALL contain the code and no sign-in link.

#### Scenario: Known address
- **WHEN** a user requests a code for their address, in any letter case
- **THEN** an email with a 6-digit code is sent to the address the operator added

#### Scenario: Lookalike address
- **WHEN** someone requests a code for an address that matches a user's only because of a lookalike letter, such as `İ` for `i`
- **THEN** nothing is sent to the address they typed

#### Scenario: A second code
- **WHEN** a user requests another code before using the first
- **THEN** only the newest code works

### Requirement: Requests don't reveal who has an account
The answer to a code request SHALL be the same whether or not the address belongs to a user.

#### Scenario: Unknown address
- **WHEN** someone requests a code for an address that isn't a user
- **THEN** the answer is the same as for a known address, it does not wait for an email to be sent, and no email is sent

### Requirement: Sign in with a code
A server SHALL create a session when given an address and its current code. A code SHALL work once, for 10 minutes, and SHALL stop working after 5 wrong tries.

#### Scenario: Correct code
- **WHEN** a user sends their address and the current code within 10 minutes
- **THEN** they are signed in, and the same code does not work again

#### Scenario: Expired code
- **WHEN** a user sends a code more than 10 minutes after requesting it
- **THEN** the server answers 401

#### Scenario: Too many wrong tries
- **WHEN** 5 wrong codes have been sent for an address
- **THEN** the correct code is refused too, until a new one is requested

#### Scenario: Two devices use one code at once
- **WHEN** two requests with the same correct code arrive together
- **THEN** exactly one of them creates a session

### Requirement: Code requests and guesses are limited
A server SHALL limit code requests to 5 per address per hour, and code requests and guesses together to 60 per client per hour. Over a limit it SHALL answer 429, whether or not the address is known.

#### Scenario: Repeated requests for one address
- **WHEN** a sixth code is requested for one address within an hour
- **THEN** the server answers 429 and sends no email

#### Scenario: One client trying many addresses
- **WHEN** one client sends its 61st code request or guess within an hour
- **THEN** the server answers 429, and other clients are unaffected

### Requirement: Only added people get in
Signing in SHALL NOT create a user. The operator SHALL be able to add a person by email address with one command, which gives them a new household of their own.

#### Scenario: Add a tester
- **WHEN** the operator adds an address
- **THEN** that person can request a code, and starts with an empty pantry nobody else can see

#### Scenario: Address already added
- **WHEN** the operator adds an address that is already a user
- **THEN** the command says so and changes nothing

### Requirement: List users
The operator SHALL be able to list every user with one command, showing their address, the date they were added, and the dates of their first and latest sign-in. Renewing a session SHALL NOT count as a sign-in.

#### Scenario: Invite not used yet
- **WHEN** the operator lists users and one was added but has never signed in
- **THEN** that user is shown with the date they were added and "not signed in yet"

#### Scenario: Signed in, then logged out
- **WHEN** a user has signed in twice and logged out
- **THEN** the list still shows the dates of their first and latest sign-in

#### Scenario: Code requested but not used
- **WHEN** a user has requested a code but not signed in with it
- **THEN** they are still shown as "not signed in yet"

### Requirement: Remove a person
The operator SHALL be able to remove a person with one command. It SHALL end their sessions and delete their household's data unless someone else is in that household.

#### Scenario: Remove a tester
- **WHEN** the operator removes a user who is alone in their household
- **THEN** their sessions stop working at once, and their pantry, settings and usage counts are gone from the database

#### Scenario: Unknown address
- **WHEN** the operator removes an address that isn't a user
- **THEN** the command says so and changes nothing

### Requirement: End a person's sessions
The operator SHALL be able to end all of a person's sessions with one command, without deleting anything else.

#### Scenario: Lost phone
- **WHEN** the operator ends the sessions of a user who is signed in on two devices
- **THEN** both devices get 401, and the user can sign in again with a code and finds their pantry and settings unchanged

#### Scenario: Unknown address
- **WHEN** the operator ends the sessions of an address that isn't a user
- **THEN** the command says so and changes nothing

### Requirement: Sessions last while they are used
A session SHALL end 30 days after it was last renewed. Renewing SHALL keep the same token, so a renewal whose answer is lost does not sign the user out.

#### Scenario: Lost answer
- **WHEN** a renewal reaches the server but its answer never reaches the app
- **THEN** the token the app still holds keeps working

#### Scenario: Two tabs open
- **WHEN** two browser tabs renew the same session at the same time
- **THEN** both stay signed in

#### Scenario: Unused session
- **WHEN** a session has not been renewed for 30 days
- **THEN** the server answers 401 and the app shows the login screen

#### Scenario: Log out
- **WHEN** a user logs out
- **THEN** that token stops working at once

### Requirement: Login screen follows the server
In a browser, the login screen SHALL show the sign-in method of the server that served the page and SHALL NOT ask for a server address. The phone app SHALL offer email sign-in to the hosted server, marked as invite-only, and connecting to your own server as equal choices on its first screen. For your own server it SHALL ask for the address, then show that server's method.

#### Scenario: Tester opens the link
- **WHEN** a signed-out person opens a hosted server in a browser
- **THEN** the first thing asked for is their email address

#### Scenario: Tester opens the phone app
- **WHEN** a person who has never signed in opens the phone app
- **THEN** they can enter their email address without being asked for a server address

#### Scenario: Self-hoster logs out
- **WHEN** a person signed in to their own server in the phone app logs out
- **THEN** the app shows the server address step with their address filled in

#### Scenario: Hosted server moves
- **WHEN** a person signed in to the hosted server installs a release with a new hosted address
- **THEN** the app uses the new address and they stay signed in

#### Scenario: Phone app and a Tailscale server
- **WHEN** a person enters the address of a Tailscale server in the phone app
- **THEN** they are signed in with Tailscale without an email step

#### Scenario: Older server
- **WHEN** the phone app connects to a server that can't say which method it uses
- **THEN** the app uses Tailscale sign-in

#### Scenario: Reload while waiting for the code
- **WHEN** a browser reloads the page after the user left it to read their email
- **THEN** the code step is still shown, for the same address

### Requirement: Enter a server address
The server address step SHALL show `https://` and `.ts.net` as fixed text and ask only for the server and tailnet names between them. It SHALL offer a way to enter a full address for a server that isn't on Tailscale, and SHALL say what to check when it can't connect.

#### Scenario: Tailscale server
- **WHEN** a person enters `openchef.yak-bebop`
- **THEN** the app connects to `https://openchef.yak-bebop.ts.net`

#### Scenario: Whole address pasted
- **WHEN** a person pastes `https://openchef.yak-bebop.ts.net` into the field
- **THEN** the field keeps `openchef.yak-bebop`, and the app connects to that address

#### Scenario: Server not on Tailscale
- **WHEN** a person chooses to enter a full address and types `openchef.example.com`
- **THEN** the app connects to `https://openchef.example.com`

#### Scenario: Nothing answers
- **WHEN** the address can't be reached
- **THEN** the app says to check the address and, for a `.ts.net` address, that Tailscale is on

#### Scenario: Not an openChef server
- **WHEN** the address answers but is not an openChef server
- **THEN** the app says there is no openChef server at that address

### Requirement: Settings show who is signed in
The account section in Settings SHALL show the signed-in address on a server with email sign-in.

#### Scenario: Tester opens Settings
- **WHEN** a user signed in by email opens Settings
- **THEN** the account section shows their address beside Log out
