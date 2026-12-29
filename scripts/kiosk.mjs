import { MODULE_ID } from "./constants.mjs";
import { getSetting, setSetting, SETTINGS } from "./settings.mjs";

const SESSION_KEY = `${MODULE_ID}.kiosk`;
const QUERY_PARAM = "dashboard";
const POPUP_NAME = `${MODULE_ID}-tablet`;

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

/**
 * Look for a screen other than the one this window is on, using the Window Management API (Chrome/Edge only,
 * over a secure context — https or localhost — and only after the user grants the "window-management"
 * permission; must be called from a user gesture).
 * @returns {Promise<{screen: ScreenDetailed|null, reason: string|null}>} `reason` is a localization key
 *   explaining why no screen was used, set whenever `screen` is null.
 */
async function pickOtherScreen() {
  if ( !("getScreenDetails" in window) ) {
    return { screen: null, reason: window.isSecureContext ? "Unsupported" : "InsecureContext" };
  }
  let details;
  try {
    details = await window.getScreenDetails();
  } catch(err) {
    console.warn(`${MODULE_ID} | Could not look up a second screen for the tablet display`, err);
    return { screen: null, reason: "PermissionDenied" };
  }
  const screen = details.screens.find(s => s !== details.currentScreen) ?? null;
  return { screen, reason: screen ? null : "SingleScreen" };
}

/**
 * Enter the tablet display. Call this from a user gesture (e.g. a button click): if the browser detects a
 * second screen, the dashboard opens full-screen there in its own window, instead of taking over this one — a
 * browser can only position a window it opens itself, never the tab the user is already looking at. Without a
 * second screen, or when the browser can't place one there (see `pickOtherScreen`), this window itself becomes
 * the tablet display instead — open a window on the other screen yourself first if that's what you want.
 */
export async function enterKiosk() {
  let { screen, reason } = await pickOtherScreen();
  if ( screen ) {
    const url = new URL(window.location.href);
    url.searchParams.set(QUERY_PARAM, "kiosk");
    const features = `left=${screen.availLeft},top=${screen.availTop},`
      + `width=${screen.availWidth},height=${screen.availHeight},popup=1`;
    const popup = window.open(url.toString(), POPUP_NAME, features);
    if ( popup ) {
      popup.focus();
      return;
    }
    reason = "PopupBlocked";
  }
  if ( reason ) ui.notifications?.info(game.i18n.localize(`PLAYERDASH.Tablet.NoSecondScreen.${reason}`));
  sessionStorage.setItem(SESSION_KEY, "1");
  window.location.reload();
}

/** Leave the tablet display: clear both triggers, then close the dedicated popup or reload this window back. */
export async function exitKiosk() {
  sessionStorage.removeItem(SESSION_KEY);
  if ( getSetting(SETTINGS.tabletMode) ) await setSetting(SETTINGS.tabletMode, false);
  if ( window.opener && !window.opener.closed ) return window.close();
  const url = new URL(window.location.href);
  url.searchParams.delete(QUERY_PARAM);
  window.location.replace(url.toString());
}
