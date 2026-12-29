import { MODULE_ID } from "./constants.mjs";
import { getSetting, setSetting, SETTINGS } from "./settings.mjs";

const SESSION_KEY = `${MODULE_ID}.kiosk`;
const QUERY_PARAM = "dashboard";

/**
 * Is this client showing the dedicated tablet display? Enabled by the `tabletMode` client setting or by opening
 * Foundry with `?dashboard=kiosk`. The query flag is kept in sessionStorage so it survives reloads of the same tab.
 */
export function detectKiosk() {
  const query = new URLSearchParams(window.location.search).get(QUERY_PARAM);
  if ( query === "kiosk" ) sessionStorage.setItem(SESSION_KEY, "1");
  else if ( query === "off" ) sessionStorage.removeItem(SESSION_KEY);
  return getSetting(SETTINGS.tabletMode) || (sessionStorage.getItem(SESSION_KEY) === "1");
}

/** Enter the tablet display for this client only: set the session flag and reload so the UI is hidden at startup. */
export function enterKiosk() {
  sessionStorage.setItem(SESSION_KEY, "1");
  window.location.reload();
}

/** Leave the tablet display: clear both triggers and reload into the normal Foundry interface. */
export async function exitKiosk() {
  sessionStorage.removeItem(SESSION_KEY);
  if ( getSetting(SETTINGS.tabletMode) ) await setSetting(SETTINGS.tabletMode, false);
  const url = new URL(window.location.href);
  url.searchParams.delete(QUERY_PARAM);
  window.location.replace(url.toString());
}
