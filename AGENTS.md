# Agent notes

- Foundry VTT v14 module for dnd5e (5.3+/6.x). Plain ES modules + ApplicationV2/Handlebars, no build step.
- Local references: Foundry core at `/Applications/Foundry Virtual Tabletop.app/Contents/Resources/app/client`, dnd5e bundle at `~/Library/Application Support/FoundryVTT/Data/systems/dnd5e/dnd5e.mjs` (grep it to confirm API signatures).
- All dnd5e API calls live in `scripts/handlers.mjs` (actions) and `scripts/data/*` (reads).
- i18n keys live under `PLAYERDASH.*` in `lang/en.json` and `lang/it.json`; keep both files in sync. Templates use the `pdLocalize` helper (supports the module language override), never `localize`.
- External panels: other modules call `api.registerPanel()` (`scripts/panels.mjs`). Panels without `tab` become tabs (`_configureRenderParts`/`_getTabsConfig`/`_preparePartContext`); panels with `tab` are injected into the host part in `_onRender` (`#renderExternalPanels`). `render()` is an alternative to `template`; `modes` filters by dashboard mode. Hooks: `dashboard-player.renderPanels`, `.stateChanged`, `.modeChanged`, `.ready`.
- Shared state snapshot: `scripts/data/state.mjs` (`prepareState`), computed once per render in `_prepareContext`; keep it plain JSON.
- Dashboard mode: `scripts/data/mode.mjs` — precedence GM `forcedMode` (world setting, synced by Foundry) > active combat > client `mode` setting.
- Tablet display (second screen): `scripts/kiosk.mjs` (`?dashboard=kiosk` / `tabletMode` setting, merged into a single client setting) → `body.pd-kiosk` CSS hides the Foundry UI. `PlayerDashboard.kiosk` is the runtime flag; internal naming stays "kiosk" even though the user-facing setting/button say "Tablet". The header button's `enterKiosk()` tries the Window Management API (`getScreenDetails()`, Chromium only, **needs a secure context — https or localhost — or the feature isn't even exposed on `window`**, plus a user gesture) first, to pop the dashboard onto a second monitor instead of taking over the current one; falls back to reloading the current window otherwise, with a `PLAYERDASH.Tablet.NoSecondScreen.<reason>` notification explaining why. The setting and `?dashboard=kiosk` always affect the current window (no gesture to hang a permission request on). The fallback only ever touches `sessionStorage`, never the `tabletMode` setting — fully quitting and reopening the client clears it.
- Combos are stored per-actor in the flag `flags.dashboard-player.combos` (see `scripts/data/combos.mjs` for the shape).
- Changelog: `scripts/data/changelog.mjs` feeds the in-app tab; keep `CHANGELOG.md` in sync. Entries are written in English.

## Verification
- Syntax: `for f in $(fd -e mjs . scripts); do node --check "$f"; done`
- JSON: `node -e 'for (const f of ["module.json","lang/en.json","lang/it.json"]) JSON.parse(require("fs").readFileSync(f,"utf8"))'`
- Templates can be compiled with Foundry's bundled Handlebars (`.../Resources/app/node_modules/handlebars`) using a stub `pdLocalize` helper.
- Real test: set `"debug": true` in `dev.config.json` (gitignored, copied from `dev.config.example.json`) and run `npm run dev:link` (`npm run dev:status` to inspect). It symlinks the repo into `Data/modules/dashboard-player`; it never moves/deletes a real folder there. Then enable in a dnd5e world.
- `tools/`, `package.json`, `dev.config*.json` are dev-only and stripped from the release zip (`.github/workflows/release.yml`).
