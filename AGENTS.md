# Agent notes

- Foundry VTT v14 module for dnd5e (5.3+/6.x). Plain ES modules + ApplicationV2/Handlebars, no build step.
- Local references: Foundry core at `/Applications/Foundry Virtual Tabletop.app/Contents/Resources/app/client`, dnd5e bundle at `~/Library/Application Support/FoundryVTT/Data/systems/dnd5e/dnd5e.mjs` (grep it to confirm API signatures).
- All dnd5e API calls live in `scripts/handlers.mjs` (actions) and `scripts/data/*` (reads).
- i18n keys live under `PLAYERDASH.*` in `lang/en.json` and `lang/it.json`; keep both files in sync. Templates use the `pdLocalize` helper (supports the module language override), never `localize`.

## Verification
- Syntax: `for f in $(fd -e mjs . scripts); do node --check "$f"; done`
- JSON: `node -e 'for (const f of ["module.json","lang/en.json","lang/it.json"]) JSON.parse(require("fs").readFileSync(f,"utf8"))'`
- Templates can be compiled with Foundry's bundled Handlebars (`.../Resources/app/node_modules/handlebars`) using a stub `pdLocalize` helper.
- Real test: symlink the folder into `~/Library/Application Support/FoundryVTT/Data/modules/dashboard-player` and enable in a dnd5e world.
