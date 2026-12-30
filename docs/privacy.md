# Privacy

openChef runs on a server you or someone in your household looks after. Your pantry and settings are stored there, and the recipe you're working on is stored on your device. The openChef project runs no server that receives your data.

Some features need another company's service. This is what each one gets.

## Recipes and pantry notes: Anthropic

Recipes come from Claude, Anthropic's AI. When you send a message on the Cook tab, your server sends Anthropic your message, the conversation so far, the open recipe, your pantry text, your household size and your equipment. When you write what changed in the pantry, it sends that note and your pantry text.

It doesn't send your name or login. The requests use the API key of whoever runs the server, so they fall under that person's agreement with Anthropic.

## Dictation: your phone or browser

The microphone uses the speech recognition of your phone or browser, which may send what you say to Google, Apple or Microsoft to turn it into text. openChef only receives the text. Typing does the same job without it.

## App updates: GitHub

The phone app asks GitHub for the latest release when it starts and when you open **About & updates**, and downloads updates from there. GitHub sees your phone's IP address. The browser version never checks.

**Report a problem** opens a GitHub form with your app and Android versions, or your browser's name and version, filled in. Nothing is sent until you submit it, and what you submit is public.

## The connection: Tailscale

Your devices reach your server through Tailscale, which knows your account and which devices are connected. The traffic between them is encrypted end to end, so Tailscale can't read it.

## This website

openchef.autrey.dev has no accounts, cookies or analytics. Cloudflare hosts it, and like any host it sees the IP address and browser of whoever opens a page.

## Questions

Ask in a [GitHub issue](https://github.com/bautrey37/openChef/issues). Report security problems [privately](../SECURITY.md) instead.
