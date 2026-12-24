import { MODULE_ID } from "./constants.mjs";
import { debugLog } from "./debug.mjs";

/**
 * Registry of panels contributed by other modules.
 * A panel without `tab` becomes an extra dashboard tab; a panel with `tab` is injected inside that tab
 * (a built-in one — "combat", "actions", "spells", "rolls", "changelog" — or another external panel's id).
 * @typedef {object} PanelDefinition
 * @property {string} id                  Unique panel id. Prefix with your module id, e.g. "chronicle.log".
 * @property {string} [template]          Path to a Handlebars template for the panel content.
 * @property {Function} [render]          (actor, state, app) => HTMLElement | string | Promise thereof.
 *                                        Alternative to `template`: one of the two is required.
 * @property {string} [tab]               Host tab id: inject the panel inside this tab instead of adding a new tab.
 * @property {"top"|"bottom"} [position]  Where to inject inside the host tab (default "top").
 * @property {string[]} [modes]           Only show the panel in these modes ("combat", "exploration", "social").
 * @property {string} [label]             Tab label (tab panels) or panel heading: a localization key or plain text.
 * @property {string} [icon]              Tab icon classes, e.g. "fa-solid fa-book".
 * @property {number} [order]             Optional ordering relative to other external panels.
 * @property {string[]} [scrollable]      CSS selectors of scrollable areas inside a tab panel.
 * @property {object} [classes]           Extra classes added to the panel root element.
 * @property {Function} [prepareContext]  async (app, context, options) => object exposed as `panel` to the template.
 *                                        `context.state` holds the shared state snapshot.
 * @property {Function} [onRender]        (app, element, state) called after every render of the panel.
 */

const registry = new Map();

export function registerPanel(definition) {
  const def = { ...definition };
  if ( !def.id || !/^[a-zA-Z][\w.-]*$/.test(def.id) ) {
    throw new Error(`${MODULE_ID} | registerPanel: panel requires a unique "id" (letters, digits, dots, dashes).`);
  }
  const hasTemplate = (typeof def.template === "string") && def.template.endsWith(".hbs");
  if ( !hasTemplate && (typeof def.render !== "function") ) {
    throw new Error(`${MODULE_ID} | registerPanel "${def.id}": provide a "template" (.hbs path) or a "render" function.`);
  }
  if ( def.tab !== undefined && (typeof def.tab !== "string" || def.tab === def.id) ) {
    throw new Error(`${MODULE_ID} | registerPanel "${def.id}": "tab" must be the id of another tab.`);
  }
  if ( def.modes !== undefined && !Array.isArray(def.modes) ) {
    throw new Error(`${MODULE_ID} | registerPanel "${def.id}": "modes" must be an array of mode ids.`);
  }
  if ( registry.has(def.id) ) console.warn(`${MODULE_ID} | Panel "${def.id}" re-registered, replacing the previous one.`);
  def.order ??= 0;
  def.scrollable ??= [""];
  def.position = (def.position === "bottom") ? "bottom" : "top";
  registry.set(def.id, def);
  debugLog("Panel registered", def);
  return def.id;
}

export function unregisterPanel(id) {
  return registry.delete(id);
}

export function getPanel(id) {
  return registry.get(id) ?? null;
}

export function registeredPanels() {
  return [...registry.values()].sort((a, b) => a.order - b.order);
}

/** Panels that become their own dashboard tab. */
export function tabPanels() {
  return registeredPanels().filter(p => !p.tab);
}

/** Panels injected inside another tab, optionally limited to one host tab. */
export function slotPanels(tab) {
  return registeredPanels().filter(p => p.tab && (!tab || (p.tab === tab)));
}

/** Is the panel visible in the given mode? */
export function panelVisibleIn(panel, mode) {
  return !panel.modes?.length || panel.modes.includes(mode);
}
