import { MODULE_ID } from "./constants.mjs";

/**
 * Translations loaded when the user forces a dashboard language different from the Foundry client language.
 * When null, every lookup is delegated to game.i18n.
 * @type {object|null}
 */
let override = null;

export async function loadLanguage() {
  const lang = game.settings.get(MODULE_ID, "language");
  if ( !lang || (lang === "auto") || (lang === game.i18n.lang) ) {
    override = null;
    return;
  }
  try {
    const response = await fetch(foundry.utils.getRoute(`modules/${MODULE_ID}/lang/${lang}.json`));
    if ( !response.ok ) throw new Error(`HTTP ${response.status}`);
    override = foundry.utils.expandObject(await response.json());
  } catch(err) {
    console.error(`${MODULE_ID} | Unable to load language "${lang}"`, err);
    override = null;
  }
}

export function localize(key) {
  if ( !key ) return "";
  const value = override ? foundry.utils.getProperty(override, key) : undefined;
  return typeof value === "string" ? value : game.i18n.localize(key);
}

export function format(key, data={}) {
  return localize(key).replace(/{([^}]+)}/g, (match, name) => data[name] ?? match);
}

export function registerHelpers() {
  Handlebars.registerHelper("pdLocalize", (key, options) => {
    const data = options?.hash ?? {};
    return Object.keys(data).length ? format(key, data) : localize(key);
  });
}
