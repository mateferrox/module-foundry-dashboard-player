import { MODULE_ID } from "./constants.mjs";

/** Is the client "Debug mode" setting enabled? Safe to call before settings are registered. */
export function isDebug() {
  try {
    return !!game.settings.get(MODULE_ID, "debug");
  } catch {
    return false;
  }
}

/** Verbose console logging, only when the "Debug mode" client setting is on. */
export function debugLog(...args) {
  if ( isDebug() ) console.debug(`${MODULE_ID} |`, ...args);
}
