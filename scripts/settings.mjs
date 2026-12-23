import { MODULE_ID } from "./constants.mjs";
import { loadLanguage } from "./i18n.mjs";

export const SETTINGS = {
  language: "language",
  theme: "theme",
  autoOpenOnTurn: "autoOpenOnTurn",
  tabletMode: "tabletMode",
  rememberPosition: "rememberPosition",
  position: "position"
};

export function registerSettings({ onLanguageChange, onThemeChange, onTabletChange }) {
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

  game.settings.register(MODULE_ID, SETTINGS.rememberPosition, {
    name: "PLAYERDASH.Settings.RememberPosition.Name",
    hint: "PLAYERDASH.Settings.RememberPosition.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, SETTINGS.position, {
    scope: "client",
    config: false,
    type: Object,
    default: {}
  });
}

export const getSetting = key => game.settings.get(MODULE_ID, key);
export const setSetting = (key, value) => game.settings.set(MODULE_ID, key, value);
