import { MODULE_ID } from "./constants.mjs";
import { loadLanguage } from "./i18n.mjs";

export const SETTINGS = {
  language: "language",
  theme: "theme",
  autoOpenOnTurn: "autoOpenOnTurn",
  tabletMode: "tabletMode",
  kioskMode: "kioskMode",
  rememberPosition: "rememberPosition",
  debug: "debug",
  position: "position",
  mode: "mode",
  forcedMode: "forcedMode"
};

export const MODES = ["combat", "exploration", "social"];

export function registerSettings({ onLanguageChange, onThemeChange, onTabletChange, onModeChange }) {
  game.settings.register(MODULE_ID, SETTINGS.language, {
    name: "PLAYERDASH.Settings.Language.Name",
    hint: "PLAYERDASH.Settings.Language.Hint",
    scope: "client",
    config: true,
    type: String,
    default: "auto",
    choices: {
      auto: "PLAYERDASH.Settings.Language.Auto",
      it: "Italiano",
      en: "English"
    },
    onChange: async () => {
      await loadLanguage();
      onLanguageChange?.();
    }
  });

  game.settings.register(MODULE_ID, SETTINGS.theme, {
    name: "PLAYERDASH.Settings.Theme.Name",
    hint: "PLAYERDASH.Settings.Theme.Hint",
    scope: "client",
    config: true,
    type: String,
    default: "auto",
    choices: {
      auto: "PLAYERDASH.Settings.Theme.Auto",
      dark: "PLAYERDASH.Settings.Theme.Dark",
      light: "PLAYERDASH.Settings.Theme.Light"
    },
    onChange: () => onThemeChange?.()
  });

  game.settings.register(MODULE_ID, SETTINGS.autoOpenOnTurn, {
    name: "PLAYERDASH.Settings.AutoOpen.Name",
    hint: "PLAYERDASH.Settings.AutoOpen.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: false
  });

  game.settings.register(MODULE_ID, SETTINGS.tabletMode, {
    name: "PLAYERDASH.Settings.Tablet.Name",
    hint: "PLAYERDASH.Settings.Tablet.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: false,
    onChange: () => onTabletChange?.()
  });

  game.settings.register(MODULE_ID, SETTINGS.kioskMode, {
    name: "PLAYERDASH.Settings.Kiosk.Name",
    hint: "PLAYERDASH.Settings.Kiosk.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: false,
    requiresReload: true
  });

  game.settings.register(MODULE_ID, SETTINGS.rememberPosition, {
    name: "PLAYERDASH.Settings.RememberPosition.Name",
    hint: "PLAYERDASH.Settings.RememberPosition.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, SETTINGS.debug, {
    name: "PLAYERDASH.Settings.Debug.Name",
    hint: "PLAYERDASH.Settings.Debug.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: false
  });

  game.settings.register(MODULE_ID, SETTINGS.position, {
    scope: "client",
    config: false,
    type: Object,
    default: {}
  });

  // Mode chosen by this player when neither the GM nor an active combat dictates it.
  game.settings.register(MODULE_ID, SETTINGS.mode, {
    scope: "client",
    config: false,
    type: String,
    default: "exploration",
    onChange: () => onModeChange?.()
  });

  // Mode imposed by the GM on every client. World scope: Foundry syncs it to all connected clients.
  game.settings.register(MODULE_ID, SETTINGS.forcedMode, {
    scope: "world",
    config: false,
    type: String,
    default: "",
    onChange: () => onModeChange?.()
  });
}

export const getSetting = key => game.settings.get(MODULE_ID, key);
export const setSetting = (key, value) => game.settings.set(MODULE_ID, key, value);
