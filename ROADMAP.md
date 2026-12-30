# Roadmap

openChef ships in themed releases. Each one is finished before the next starts, and each ends with a signed APK under Releases ([docs/releasing.md](docs/releasing.md)). There are no dates.

The 0.x releases are for early users and collaborators: the repo is public, but openChef is not announced. 1.0 is the public release.

## Principles

- **The pantry has to be painless.** If keeping it current takes manual work, it goes stale and stops being useful. Plain text is the default, with no amounts or expiry dates to keep up. Structured features such as barcodes stay optional.
- **Safety lives in code.** Allergies are blocked by the server, not only asked of the AI.
- **Your server, your data.** Self-hosting comes first: the server runs at home and is reached over Tailscale, with nothing open to the internet. A hosted server is a choice for people who can't run one, never a requirement.

## Releases up to 1.0

Each release is a milestone that says what the release is for and when it is done, and lists its issues. Fixes and polish found while cooking are done as needed, outside any milestone.

- [v0.1: A working app](https://github.com/bautrey37/openChef/milestone/1)
- [v0.2: Painless pantry](https://github.com/bautrey37/openChef/milestone/3)
- [v1.0: Public release](https://github.com/bautrey37/openChef/milestone/4)

## Later, in proposed order

A theme gets a version number and a milestone when it becomes next. 1.0 does not wait for all of them.

1. **Cookbook:** save the recipes you cook. After cooking, rate the recipe and note how it went and what to change. Browse past recipes and cook one again without starting over, and the AI uses your notes to make it better next time.
2. **Nutrition, with [openNutrition](https://github.com/DuarteSantos8/openNutrition):** link your openNutrition server in settings with a pairing code, the way openGym links to it. Recipes show nutrition per serving that openNutrition works out from the ingredients, and when cooking is done, the portion you ate is logged in openNutrition, so openChef keeps no meal log. openNutrition's tokens only read daily totals today, so this needs it to add scopes for food lookup and for logging a meal.
3. **Any model:** choose the AI provider, model and key in settings, through [ReqLLM](https://github.com/agentjido/req_llm). A comparison runs the same requests on each model and reports speed, cost per recipe and quality, to pick a good default and show which providers work. Local models are supported once the three test pantries pass on one Ollama model.
4. **Diet:** choose a diet in settings, such as vegetarian, vegan or keto, and the recipes follow it. The pantry marks items that don't fit the diet. One diet covers the whole household until Household gives each person their own.
5. **Household:** several users in one household, each with their own settings: allergies (blocked in code), diet and dislikes. Kid mode builds on them: healthy recipes from what is in stock that a picky eater will accept, based on what they like and refuse.
6. **Meals:** cook one meal from several recipes, such as tacos from guacamole, pico de gallo and seasoned beef, and switch between them easily while cooking. Hand one recipe to another household member's phone so two people cook parts of the meal at once. Needs Household's multiple users.
7. **Shopping:** barcode scanning with [Open Food Facts](https://world.openfoodfacts.org/) lookup, and a shopping list for missing items.
8. **Substitutes:** when a recipe calls for something you don't have, find a substitute that is in stock. Ranking swaps with [FlavorGraph](https://github.com/lamypark/FlavorGraph) in a small Python service is experimental: it was built for food pairing, so it has to prove it finds good swaps first. Needs the structured items from Shopping.
9. **Kitchens:** a pantry per kitchen, for travel, a second home or a move, and an offline pantry on the phone with sync.
10. **Bar:** cocktail mode. Keep the liquor cabinet as its own pantry and get cocktails made from it.
11. **Connect:** an MCP server so Claude can read openChef, import from Grocy and Mealie, and recipe import from a URL or photo.
12. **Languages:** translations into other languages; v0.x is English only.

## Undecided

- Meal plans. Other apps cover them, and they add upkeep.

## Future

- **Hosted openChef,** for people who can't self-host or don't pay for an AI service themselves. It starts as an invite-only server for testers. Every recipe is a paid AI call, so the hosted version has a paid plan to cover it. Self-hosting with your own AI key stays free, and the hosted server's code stays public under AGPL-3.0.
- Apps on Google Play and the App Store

## Not planned

- Nutrition tracking and calorie goals: openNutrition does that, and Nutrition sends it the meals
- Receipt scanning
