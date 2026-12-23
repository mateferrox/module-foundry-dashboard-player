import { MODULE_ID } from "./constants.mjs";

/**
 * Registry of panels contributed by other modules. Each panel becomes an extra tab in the dashboard.
 * @typedef {object} PanelDefinition
 * @property {string} id                  Unique panel id (used as part id and tab id). Prefix with your module id,
 *                                        e.g. "chronicle.log".
 * @property {string} template            Path to a Handlebars template for the panel content.
 * @property {string} label               Tab label: a localization key or plain text.
 * @property {string} [icon]              Tab icon classes, e.g. "fa-solid fa-book".
 * @property {number} [order]             Optional tab ordering relative to other external panels.
 * @property {string[]} [scrollable]      CSS selectors of scrollable areas inside the panel.
 * @property {object} [classes]           Extra classes added to the panel root element.
 * @property {Function} [prepareContext]  async (app, context, options) => object merged into `context.panel`
 *                                        before the template renders.
 * @property {Function} [onRender]        (app, element) called after every render of the panel.
 */

const registry = new Map();

export function registerPanel(definition) {
  const def = { ...definition };
  if ( !def.id || !/^[a-zA-Z][\w.-]*$/.test(def.id) ) {
    throw new Error(`${MODULE_ID} | registerPanel: panel requires a unique "id" (letters, digits, dots, dashes).`);
  }
  if ( typeof def.template !== "string" || !def.template.endsWith(".hbs") ) {
    throw new Error(`${MODULE_ID} | registerPanel "${def.id}": "template" must be a path to a .hbs file.`);
  }
  if ( registry.has(def.id) ) console.warn(`${MODULE_ID} | Panel "${def.id}" re-registered, replacing the previous one.`);
  def.order ??= 0;
  def.scrollable ??= [""];
  registry.set(def.id, def);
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
