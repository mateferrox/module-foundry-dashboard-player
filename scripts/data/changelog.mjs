import { MODULE_ID } from "../constants.mjs";

/**
 * Changelog shown in the dashboard "Changelog" tab — and mirrored in CHANGELOG.md.
 * Write entries in English, newest version first.
 * Shape: { version: string, date: string, changes: string[] }
 */
export const CHANGELOG = [
  {
    version: "0.4.0",
    date: "2026-12-29",
    changes: [
      "Added inline descriptions: a toggle on every action, spell, inventory item, feature and resource shows its full text right in the dashboard, no need to post it to chat",
      "Added an Inventory tab: weapons, equipment, tools, consumables, loot and containers, with quantity, weight, equip toggle, rarity and attunement",
      "Added a Features & Traits list in the Inventory tab, covering class/race/background features that have no clickable activity (Metamagic options, Channel Divinity options, Fighting Style, racial traits…)",
      "Added a Class Resources section in the Rolls tab: the generic Primary/Secondary/Tertiary resource pools from the character sheet (Ki points, Sorcery Points, Channel Divinity uses, Superiority Dice…), adjustable with +/-"
    ]
  },
  {
    version: "0.3.3",
    date: "2026-12-29",
    changes: [
      "Added a notification explaining why the tablet display stays on the current window when it can't be placed on a second screen (insecure connection, unsupported browser, single screen, blocked popup, denied permission)"
    ]
  },
  {
    version: "0.3.2",
    date: "2026-12-29",
    changes: [
      "The tablet display button now opens the dashboard on a second monitor when the browser supports it (Chrome/Edge, Window Management API), instead of taking over the current screen",
      "Exiting the tablet display closes its dedicated window when it was opened that way, instead of just navigating it away"
    ]
  },
  {
    version: "0.3.1",
    date: "2026-12-29",
    changes: [
      "Merged tablet mode and kiosk mode into a single \"Tablet display\" client setting: one button, one setting, same full-screen behavior (a dedicated tablet or device is needed to view it)",
      "Removed Leonida Comberlato from the module authors"
    ]
  },
  {
    version: "0.3.0",
    date: "2026-12-24",
    changes: [
      "Added dashboard modes (combat/exploration/social) in the header: combat switches on automatically in an active combat",
      "Added GM mode lock: the GM can impose a mode on every player's dashboard in real time",
      "Added kiosk mode for a tablet second screen: dashboard only, full screen, via ?dashboard=kiosk or a client setting",
      "Panel API: panels can be injected inside existing tabs (tab + position) and rendered with a render() function",
      "Panel API: panels can be limited to specific modes",
      "Added shared state snapshot for other modules: api.getState() and the dashboard-player.stateChanged hook",
      "Added dashboard-player.modeChanged hook, api.getMode()/setMode(), richer renderPanels hook payload",
      "Added Debug mode client setting (verbose console logging)",
      "Developer tooling: npm run dev:link symlinks the repository into the local Foundry data folder"
    ]
  },
  {
    version: "0.2.0",
    date: "2026-12-23",
    changes: [
      "Added opening combos: per-character prepared move sequences, editable in the Combat tab",
      "Added bonus-action conflict hint: economy pips show how many options compete for each slot",
      "Added remaining-movement bar fed by Foundry v14 token movement history",
      "Added focus modes in the Rolls tab (combat/exploration/social) with strengths and weaknesses",
      "Added panel API: other modules can register dashboard tabs via api.registerPanel()",
      "Added tablet mode: near-fullscreen, map-free layout via header button or client setting",
      "Added this Changelog tab",
      "Added dashboard button to the character sheet window header",
      "Added Token HUD button and actor sidebar context-menu entry to open the dashboard",
      "Fixed buttons overflowing their fixed height (icons misaligned in common actions)"
    ]
  },
  {
    version: "0.1.5",
    date: "2026-12-23",
    changes: [
      "Fixed Font Awesome icons missing in window header controls",
      "Release workflow fixes: stable manifest URL, changelog-safe version patch"
    ]
  },
  {
    version: "0.1.1",
    date: "2026-12-23",
    changes: [
      "Added dashboard theme setting (auto/dark/light)",
      "Added project URL to the module manifest"
    ]
  },
  {
    version: "0.1.0",
    date: "2026-12-23",
    changes: [
      "Initial release: floating per-player dashboard for D&D 5e",
      "Combat overview: initiative order, action economy tracker, death saves",
      "Actions tab: items grouped by activation type, common actions, filters",
      "Spells tab: clickable spell slots, spells by level, concentration",
      "Rolls tab: abilities, skills, tools, resources, consumables, rests, conditions",
      "Italian/English dashboard language setting, remember-position setting"
    ]
  }
];

export function prepareChangelog() {
  return {
    versions: CHANGELOG,
    moduleVersion: game.modules.get(MODULE_ID)?.version ?? ""
  };
}
