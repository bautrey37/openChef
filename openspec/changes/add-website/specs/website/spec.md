# Spec Delta

## Purpose

Shows people what openChef is, how to run it and what happens to their data, without collecting anything about them.

## ADDED Requirements

### Requirement: Home page
The home page SHALL say what openChef does, show the app, list what running it takes, and link to the self-hosting instructions and the Android app. It SHALL say that openChef is an early release and name the current version.

#### Scenario: First visit
- **WHEN** someone opens `openchef.autrey.dev`
- **THEN** they see what openChef does and a link to set it up without scrolling, on a phone and on a computer

#### Scenario: What it takes
- **WHEN** someone reads the home page
- **THEN** it names Docker, Tailscale and an Anthropic API key as requirements

#### Scenario: Getting the app
- **WHEN** someone follows the link to the Android app
- **THEN** they reach the latest release on GitHub

### Requirement: Common questions
The home page SHALL answer the questions people ask before setting openChef up, and each answer SHALL say plainly what doesn't work yet.

#### Scenario: Allergies
- **WHEN** someone opens the question about allergies
- **THEN** the answer says that nothing checks recipes for allergens and that they have to read the ingredients themselves

#### Scenario: Linking to the questions
- **WHEN** someone opens `openchef.autrey.dev/#faq`
- **THEN** the page opens at the questions

### Requirement: Docs come from the repository
The site SHALL publish `docs/self-hosting.md`, `docs/user-guide.md`, `docs/privacy.md` and `CHANGELOG.md` as written there. Links between them SHALL lead to the site's pages, and links to other files in the repository SHALL lead to GitHub.

#### Scenario: A doc is edited
- **WHEN** a change to the user guide reaches `main`
- **THEN** the site shows it without another edit

#### Scenario: A broken link
- **WHEN** a published file links to a file that doesn't exist
- **THEN** the build fails and names the file and the link

### Requirement: Findable
Search engines SHALL be allowed to index every page. Each page SHALL have its own title and description, and the site SHALL publish a sitemap.

#### Scenario: Shared link
- **WHEN** someone shares a link to the site in a chat app
- **THEN** the preview shows a title, a description and an image

### Requirement: No tracking
The site SHALL set no cookies, run no analytics and load nothing from other companies' servers.

#### Scenario: Opening a page
- **WHEN** a browser opens any page
- **THEN** every request goes to the site's own address

### Requirement: Usable by everyone
Every page SHALL work without JavaScript, by keyboard, at phone width, in light and dark mode, and with reduced motion.

#### Scenario: No JavaScript
- **WHEN** someone opens a page with JavaScript off
- **THEN** all its text, pictures and links are there

### Requirement: Demo
The site SHALL offer the real app with a sample pantry at `/demo/`. The demo SHALL need no account and make no AI requests, and SHALL say that its answers are prepared.

#### Scenario: Choosing an idea
- **WHEN** a visitor picks any of the three recipe ideas
- **THEN** that recipe opens and can be cooked step by step

#### Scenario: Typing something else
- **WHEN** a visitor sends a message the demo has no prepared answer for
- **THEN** it says this is a demo and which messages it can answer
