import { resolveActor } from "./actor-resolver.mjs";
import { ALL_PARTS, TEMPLATE_PATH } from "./constants.mjs";
import { prepareActions } from "./data/actions.mjs";
import { prepareCombat } from "./data/combat.mjs";
import { prepareHeader } from "./data/header.mjs";
import { prepareResources } from "./data/resources.mjs";
import { prepareSpells } from "./data/spells.mjs";
import { HANDLERS, onContextMenu } from "./handlers.mjs";
import { localize } from "./i18n.mjs";
import { getSetting, setSetting, SETTINGS } from "./settings.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

const TAB_ICONS = {
  combat: "fa-solid fa-swords",
  actions: "fa-solid fa-hand-fist",
  spells: "fa-solid fa-wand-sparkles",
  rolls: "fa-solid fa-dice-d20"
};

export default class PlayerDashboard extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(options={}) {
    const saved = getSetting(SETTINGS.rememberPosition) ? getSetting(SETTINGS.position) : null;
    if ( saved && Number.isFinite(saved.left) ) {
      options = foundry.utils.mergeObject({ position: saved }, options, { inplace: false });
    }
    super(options);
    this.actor = resolveActor();
  }

  /** @type {PlayerDashboard|null} */
  static #instance = null;

  static get instance() {
    return this.#instance;
  }

  static async open({ tab }={}) {
    this.#instance ??= new this();
    const app = this.#instance;
    app.refreshActor({ render: false });
    if ( tab ) app.tabGroups.primary = tab;
    await app.render({ force: true });
    return app;
  }

  static toggle() {
    if ( this.#instance?.rendered ) return this.#instance.close();
    return this.open();
  }

  /** @override */
  static DEFAULT_OPTIONS = {
    id: "player-dashboard",
    classes: ["player-dashboard"],
    tag: "div",
    window: {
      title: "PLAYERDASH.Title",
      icon: "fa-solid fa-gauge-high",
      resizable: true,
      minimizable: true
    },
    position: {
      width: 540,
      height: 680
    },
    actions: HANDLERS
  };

  /** @override */
  static PARTS = {
    header: { template: `${TEMPLATE_PATH}/parts/header.hbs` },
    tabs: { template: `${TEMPLATE_PATH}/parts/tabs.hbs` },
    combat: { template: `${TEMPLATE_PATH}/parts/combat.hbs`, scrollable: [""] },
    actions: { template: `${TEMPLATE_PATH}/parts/actions.hbs`, scrollable: [""] },
    spells: { template: `${TEMPLATE_PATH}/parts/spells.hbs`, scrollable: [""] },
    rolls: { template: `${TEMPLATE_PATH}/parts/rolls.hbs`, scrollable: [""] }
  };

  /** @override */
  static TABS = {
    primary: {
      tabs: Object.entries(TAB_ICONS).map(([id, icon]) => ({ id, icon })),
      labelPrefix: "PLAYERDASH.Tabs",
      initial: "combat"
    }
  };

  /** @type {Actor|null} */
  actor = null;

  /** Local, client-only UI filters. */
  filters = {
    actions: { equipped: true, available: false },
    spells: { unprepared: false }
  };

  /** Local action-economy tracker for the current turn. */
  economy = { action: false, bonus: false, reaction: false };

  #pendingParts = new Set();

  #debouncedRender = foundry.utils.debounce(() => {
    const parts = Array.from(this.#pendingParts);
    this.#pendingParts.clear();
    if ( this.rendered && parts.length ) this.render({ parts });
  }, 100);

  /* -------------------------------------------- */

  get title() {
    const base = localize("PLAYERDASH.Title");
    return this.actor ? `${base}: ${this.actor.name}` : base;
  }

  /**
   * Re-evaluate which actor to show (e.g. GM selecting a different token).
   * @param {object} [options]
   * @param {boolean} [options.render=true]
   */
  refreshActor({ render=true }={}) {
    const next = resolveActor();
    if ( next?.uuid === this.actor?.uuid ) return;
    this.actor = next;
    this.economy = { action: false, bonus: false, reaction: false };
    if ( render ) this.queueRender(ALL_PARTS);
  }

  /**
   * Queue a debounced re-render of specific parts.
   * @param {string[]} parts
   */
  queueRender(parts=ALL_PARTS) {
    if ( !this.rendered ) return;
    for ( const p of parts ) this.#pendingParts.add(p);
    this.#debouncedRender();
  }

  resetEconomy() {
    this.economy = { action: false, bonus: false, reaction: false };
    this.queueRender(["combat"]);
  }

  markEconomy(type) {
    if ( !(type in this.economy) || !game.combat?.started ) return;
    this.economy[type] = true;
    this.queueRender(["combat"]);
  }

  toggleEconomy(type) {
    if ( !(type in this.economy) ) return;
    this.economy[type] = !this.economy[type];
    this.queueRender(["combat"]);
  }

  /* -------------------------------------------- */
  /*  Rendering                                   */
  /* -------------------------------------------- */

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    for ( const tab of Object.values(context.tabs ?? {}) ) tab.label = localize(tab.label);
    context.actor = this.actor;
    context.isGM = game.user.isGM;
    context.isOwner = !!this.actor?.isOwner;
    return context;
  }

  /** @override */
  async _preparePartContext(partId, context, options) {
    context = await super._preparePartContext(partId, context, options);
    const actor = this.actor;
    if ( partId in (context.tabs ?? {}) ) context.tab = context.tabs[partId];
    if ( !actor ) return context;
    switch ( partId ) {
      case "header": context.header = prepareHeader(actor); break;
      case "combat": context.combat = prepareCombat(actor, this.economy); break;
      case "actions": context.actions = prepareActions(actor, this.filters.actions); break;
      case "spells": context.spells = prepareSpells(actor, this.filters.spells); break;
      case "rolls": context.rolls = prepareResources(actor); break;
    }
    return context;
  }

  /** @override */
  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options);
    this.element.addEventListener("contextmenu", onContextMenu.bind(this));
    this.applyTheme();
  }

  /**
   * Apply the configured color scheme to the dashboard window, independently of the global Foundry theme.
   * "auto" leaves the window at whatever the client's Foundry theme dictates.
   */
  applyTheme() {
    if ( !this.element ) return;
    const theme = getSetting(SETTINGS.theme);
    this.element.classList.remove("themed", "theme-dark", "theme-light");
    if ( theme !== "auto" ) this.element.classList.add("themed", `theme-${theme}`);
  }

  /** @override */
  async _onRender(context, options) {
    await super._onRender(context, options);
    const title = this.title;
    const titleEl = this.window?.title;
    if ( titleEl && (titleEl.textContent !== title) ) titleEl.textContent = title;
  }

  /** @override */
  setPosition(position) {
    const result = super.setPosition(position);
    this.#savePosition();
    return result;
  }

  #savePosition = foundry.utils.debounce(() => {
    if ( !getSetting(SETTINGS.rememberPosition) || !this.rendered ) return;
    const { left, top, width, height } = this.position;
    setSetting(SETTINGS.position, { left, top, width, height });
  }, 500);

  /* -------------------------------------------- */
  /*  Document change routing                     */
  /* -------------------------------------------- */

  /**
   * Is the given actor the one shown by the dashboard?
   * @param {Actor|null} actor
   */
  isShown(actor) {
    return !!actor && !!this.actor && (actor.uuid === this.actor.uuid);
  }

  static registerHooks() {
    const app = () => this.#instance;
    const actorOf = doc => {
      let parent = doc?.parent;
      while ( parent && !(parent instanceof Actor) ) parent = parent.parent;
      return parent ?? null;
    };

    Hooks.on("updateActor", actor => {
      const a = app();
      if ( !a ) return;
      if ( a.isShown(actor) ) a.queueRender(ALL_PARTS);
      else if ( game.combat?.combatants.some(c => c.actor?.uuid === actor.uuid) ) a.queueRender(["combat"]);
    });

    for ( const hook of ["createItem", "updateItem", "deleteItem"] ) {
      Hooks.on(hook, item => {
        const a = app();
        if ( a?.isShown(item.parent) ) a.queueRender(["header", "actions", "spells", "rolls"]);
      });
    }

    for ( const hook of ["createActiveEffect", "updateActiveEffect", "deleteActiveEffect"] ) {
      Hooks.on(hook, effect => {
        const a = app();
        if ( a?.isShown(actorOf(effect)) ) a.queueRender(ALL_PARTS);
      });
    }

    for ( const hook of ["createCombat", "deleteCombat", "createCombatant", "updateCombatant", "deleteCombatant",
      "combatStart"] ) {
      Hooks.on(hook, () => app()?.queueRender(["combat"]));
    }

    Hooks.on("updateCombat", (combat, changes) => {
      const turnChanged = ("turn" in changes) || ("round" in changes);
      const actor = resolveActor();
      const isMyTurn = turnChanged && combat.started && !!actor && (combat.combatant?.actor?.uuid === actor.uuid);
      if ( isMyTurn ) {
        app()?.resetEconomy();
        if ( getSetting(SETTINGS.autoOpenOnTurn) ) this.open({ tab: "combat" });
      }
      app()?.queueRender(["combat"]);
    });

    Hooks.on("updateToken", (token, changes) => {
      const a = app();
      if ( ("delta" in changes) && a?.isShown(token.actor) ) a.queueRender(ALL_PARTS);
    });

    Hooks.on("controlToken", () => {
      if ( game.user.isGM ) app()?.refreshActor();
    });

    Hooks.on("dnd5e.postUseActivity", activity => {
      const a = app();
      if ( a?.isShown(activity.actor) ) a.markEconomy(activity.activation?.type);
    });
  }
}
