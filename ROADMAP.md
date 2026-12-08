# Roadmap

openChef ships in themed releases. Each one is finished before the next starts, and each ends with a signed APK under Releases ([docs/releasing.md](docs/releasing.md)). There are no dates.

The 0.x releases are for early users and collaborators: the repo is public, but openChef is not announced. 1.0 is the public release.

## Principles

- **The pantry has to be painless.** If keeping it current takes manual work, it goes stale and stops being useful. Plain text is the default, with no amounts or expiry dates to keep up. Structured features such as barcodes stay optional.
- **Safety lives in code.** Allergies are blocked by the server, not only asked of the AI.
- **Your server, your data.** It runs at home and is reached over Tailscale; nothing is open to the internet.

## Releases up to 1.0

Each release is a milestone that says what the release is for and when it is done, and lists its issues.

- [v0.1: A working app](https://github.com/bautrey37/openChef/milestone/1)
- [v0.2: Refine the MVP](https://github.com/bautrey37/openChef/milestone/2)
- [v0.3: Painless pantry](https://github.com/bautrey37/openChef/milestone/3)
- [v1.0: Public release](https://github.com/bautrey37/openChef/milestone/4)

## Later, in proposed order

A theme gets a version number and a milestone when it becomes next. 1.0 does not wait for all of them.

1. **Cookbook:** save the recipes you cook. After cooking, rate the recipe and note how it went and what to change. Browse past recipes and cook one again without starting over, and the AI uses your notes to make it better next time.
2. **Any model:** choose the AI provider, model and key in settings, through [ReqLLM](https://github.com/agentjido/req_llm). A comparison runs the same requests on each model and reports speed, cost per recipe and quality, to pick a good default and show which providers work. Local models are supported once the three test pantries pass on one Ollama model. Run from the published image instead of building from source.
3. **Diet:** choose a diet in settings, such as vegetarian, vegan or keto, and the recipes follow it. The pantry marks items that don't fit the diet. One diet covers the whole household until Household gives each person their own.
4. **Household:** several users in one household, each with their own settings: allergies (blocked in code), diet and dislikes. Kid mode builds on them: healthy recipes from what is in stock that a picky eater will accept, based on what they like and refuse.
5. **Meals:** cook one meal from several recipes, such as tacos from guacamole, pico de gallo and seasoned beef, and switch between them easily while cooking. Hand one recipe to another household member's phone so two people cook parts of the meal at once. Needs Household's multiple users.
6. **Shopping:** barcode scanning with [Open Food Facts](https://world.openfoodfacts.org/) lookup, and a shopping list for missing items.
7. **Substitutes:** when a recipe calls for something you don't have, find a substitute that is in stock. Ranking swaps with [FlavorGraph](https://github.com/lamypark/FlavorGraph) in a small Python service is experimental: it was built for food pairing, so it has to prove it finds good swaps first. Needs the structured items from Shopping.
8. **Kitchens:** a pantry per kitchen, for travel, a second home or a move, and an offline pantry on the phone with sync.
9. **Bar:** cocktail mode. Keep the liquor cabinet as its own pantry and get cocktails made from it.
10. **Connect:** an MCP server so Claude can read openChef, import from Grocy and Mealie, and recipe import from a URL or photo.
11. **Languages:** translations into other languages; v0.x is English only.

## Undecided

- Meal plans. Other apps cover them, and they add upkeep.

## Future

- **Hosted openChef,** for people who can't self-host or don't pay for an AI service themselves. Every recipe is a paid AI call, so the hosted version has a paid plan to cover it. Self-hosting with your own AI key stays free, and the hosted server's code stays public under AGPL-3.0.
- Apps on Google Play and the App Store

## Not planned

- Nutrition tracking, calorie goals and receipt scanning
