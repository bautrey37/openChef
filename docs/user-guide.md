# User guide

How to use openChef. It runs on a server: either one you were invited to, or one you or someone in your household runs. To set one up, see [Self-hosting](../README.md#self-hosting) in the README.

## Get started

There are no passwords. How you sign in depends on the server.

### You were invited by email

- **Browser:** open the address in your invitation. This works on any phone or computer, and is the only way on an iPhone.
- **Android app:** [install it](#install-the-android-app), then use **Sign in with email** on the first screen.

Enter the email address that was invited, tap **Email me a code**, and type the 6 digits from the email. A code works once, for 10 minutes, and only the newest one works. You stay signed in until you haven't opened openChef for 30 days.

If no code arrives, look in your spam folder and check the address for typing mistakes. openChef doesn't say whether an address was invited, so ask the person who invited you which one they added.

### Your household runs the server

You need Tailscale on your device, on and logged in with an account the server knows. Whoever runs the server adds your Tailscale login.

- **Browser:** open the server's address, such as `https://openchef.<your tailnet>.ts.net`, and tap **Log in**.
- **Android app:** [install it](#install-the-android-app), tap **Connect to my server**, and enter the part of the address between `https://` and `.ts.net`, such as `openchef.yak-bebop`. To find it, open the Tailscale app and tap the `openchef` machine: its full name is listed with its addresses. You can also paste the whole address.

If your server isn't on Tailscale, tap **Not on Tailscale?** and enter its full address.

If login says the server doesn't know you, your Tailscale login hasn't been added yet.

### Install the Android app

1. On your phone, open the [latest release](https://github.com/bautrey37/openChef/releases/latest) and tap the `.apk` file under **Assets**.
2. Your browser may warn that the file could be harmful, because it doesn't come from Google Play. Choose to download it anyway.
3. Open the file. The first time, Android says your browser isn't allowed to install apps: tap **Settings**, allow it, and go back.
4. Tap **Install**. If Google Play Protect offers to scan the app, let it.

The wording differs between phones. After this, the app [updates itself](#updates).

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

## Your data on a hosted server

This is about servers you sign in to with an email address. On a server your household runs, everything stays on that server, apart from what recipes and pantry updates send to Anthropic.

**What the server stores**

- Your email address, when you were added, and when you first and last signed in.
- Your pantry and settings.
- How many requests your household sent to the AI each day.
- A scrambled copy of your session and of the code you were sent, which can't be turned back into the original.

The recipe you're working on and its conversation stay on your device. The server passes them to the AI and doesn't keep them.

The person who runs the server can read what it stores.

**Who else receives data**

- **Anthropic** gets your messages, pantry, household size, equipment and the open recipe, to write recipes and pantry updates. It doesn't get your email address.
- **Resend** gets your email address and the code, to send the email.
- **Cloudflare** carries everything between you and the server, so it sees your IP address and the traffic.

The app itself also contacts others for [dictation](#dictation) and [updates](#updates).

**Have it deleted**

Ask the person who invited you. They delete your address, pantry, settings and counts from the server at once. If you share a household with someone who stays, the household's pantry, settings and counts are kept. Backups are deleted after 30 days. Logging out clears the recipe from your device.
