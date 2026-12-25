# User guide

How to use openChef once someone in your household runs the server. To set one up, see [Self-hosting](self-hosting.md).

## Get started

You need Tailscale on your device, logged in with an account the server knows. Whoever runs the server adds your Tailscale login as a user. There are no passwords.

- **Phone:** install the `.apk` from the [latest release](https://github.com/bautrey37/openChef/releases/latest). At login, enter the server's full address, such as `https://openchef.<your tailnet>.ts.net`.
- **Browser:** open the server's address. Leave the address field empty and log in.

If login says the server doesn't know you, your Tailscale login hasn't been added yet.

## Pantry

The pantry is one block of text in three parts. Tap **Add the three headings** to start, write under each, and tap **Save**.

<img src="images/pantry.webp" width="260" alt="The Pantry tab with staples, use up and swaps filled in">

- **Staples** are what is always in the kitchen. Recipes assume you have them.
- **Use up** is what needs cooking soon. Recipe ideas start from these, and recipes mark the ones they use.
- **Swaps** are substitutions you're happy with, and where one doesn't work.

Leave out amounts and dates. Every recipe request reads the text as you wrote it, so a note like "no fresh herbs this week" works too.

To keep it current, write or [dictate](#dictation) what changed in the box above the text, such as "bought eggs, used up the spinach", and tap the arrow. Claude proposes the edits part by part: **Apply** saves them, **Discard** leaves the pantry as it was. You can still edit the text yourself.

<img src="images/pantry-update.webp" width="260" alt="Proposed edits: rice vinegar added to Staples, mushrooms added to Use up and half a lemon taken out">

## Settings

- **Household:** how many people you cook for. New recipes are sized for them.
- **Units:** metric or US amounts. An open recipe switches straight away.
- **Equipment:** recipes use only what is ticked.
- **About & updates:** the app version, [updates](#updates) and links to GitHub.

Changes save as you make them.

<img src="images/settings.webp" width="260" alt="The Settings tab with household size, units, equipment and an About &amp; updates row">

## Cook

Ask on the Cook tab, or tap a suggestion such as **What can I cook tonight?** You get three ideas. Pick one and the full recipe opens.

<img src="images/cook-ideas.webp" width="260" alt="Three recipe ideas that use up spinach, lemon and chicken"> <img src="images/recipe.webp" width="260" alt="The recipe with servings and Start cooking">

Once a recipe is open, change it by asking: "make it vegetarian", "no oven", "I only have 20 minutes". The recipe updates and marks what changed in yellow, with Claude's reply at the bottom of the screen. Tap **Keep** to clear the marks, or **Undo** to put the recipe back.

On a phone, swipe sideways or tap the chat button beside the message box to see the conversation. On a wider screen, such as a computer, the conversation sits beside the recipe.

<img src="images/cook-desktop.webp" width="540" alt="On a computer, the conversation beside the recipe">

Change the servings with **−** and **+**. Amounts scale; steps don't change. Pick metric or US amounts in Settings.

To begin a new recipe, tap **Start over** at the end of the conversation. **Undo** right after brings the old one back.

The recipe you're working on stays on this device until you start over or log out.

## Cook view

Tap **Start cooking** to go step by step. Swipe sideways or tap **Next step** to move between steps. The current step shows the ingredients it adds, with their amounts. Steps with a wait have a timer button; the phone vibrates when the timer ends. **Ingredients** shows the whole list. The screen stays on.

Leave the cook view at any time and come back with **Resume at step N**. **Done cooking** at the last step ends it.

<img src="images/cook-view.webp" width="260" alt="The cook view on step 3 of 5, with a running timer">

## Dictation

Tap the microphone next to the pantry box or the chat box and say what you would type. The words appear as you speak; tap the microphone again to stop, then check the text and send it.

Dictation uses the speech recognition of your phone or browser, which may send what you say to Google, Apple or Microsoft to turn it into text. openChef only receives the text. The microphone appears only where speech recognition is available: in the phone app and in browsers such as Chrome, Edge and Safari, but not Firefox.

## Updates

The phone app asks GitHub for the latest release when it starts and when you open **Settings → About & updates**, so GitHub sees your phone's IP address. When a new version is out, a red dot shows on **Settings**. Tap **Update** on the About & updates page: openChef downloads the new version, checks it against the checksum GitHub lists for it, and Android asks to install it. The first time, Android asks you to allow openChef to install apps.

The browser version updates with the server, so it never checks.

**Report a problem** opens GitHub's issue form with your app and Android versions filled in. openChef sends nothing itself, and you need a GitHub account to send the report.
