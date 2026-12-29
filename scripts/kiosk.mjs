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
 * and only after the user grants the "window-management" permission — must be called from a user gesture).
 * @returns {Promise<ScreenDetailed|null>}
 */
async function pickOtherScreen() {
  if ( !("getScreenDetails" in window) ) return null;
  try {
    const details = await window.getScreenDetails();
    return details.screens.find(s => s !== details.currentScreen) ?? null;
  } catch(err) {
    console.warn(`${MODULE_ID} | Could not look up a second screen for the tablet display`, err);
    return null;
  }
}

/**
 * Enter the tablet display. Call this from a user gesture (e.g. a button click): if the browser detects a
 * second screen, the dashboard opens full-screen there in its own window, instead of taking over this one — a
 * browser can only position a window it opens itself, never the tab the user is already looking at. Without a
 * second screen, or on a browser that doesn't support it (Firefox, Safari, some Electron builds), this window
 * itself becomes the tablet display instead.
 */
export async function enterKiosk() {
  const screen = await pickOtherScreen();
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
  }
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
