import { resolveActor } from "./actor-resolver.mjs";
import { ALL_PARTS, TEMPLATE_PATH } from "./constants.mjs";
import { prepareActions } from "./data/actions.mjs";
import { prepareChangelog } from "./data/changelog.mjs";
import { prepareCombat } from "./data/combat.mjs";
import { prepareCombos } from "./data/combos.mjs";
import { prepareHeader } from "./data/header.mjs";
import { prepareResources } from "./data/resources.mjs";
import { prepareSpells } from "./data/spells.mjs";
import { HANDLERS, onComboFieldChange, onContextMenu } from "./handlers.mjs";
import { localize } from "./i18n.mjs";
import { getPanel, registeredPanels } from "./panels.mjs";
import { getSetting, setSetting, SETTINGS } from "./settings.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

const TAB_ICONS = {
  combat: "fa-solid fa-swords",
  actions: "fa-solid fa-hand-fist",
  spells: "fa-solid fa-wand-sparkles",
  rolls: "fa-solid fa-dice-d20",
  changelog: "fa-solid fa-scroll"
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

  static async open({ tab, actor }={}) {
    this.#instance ??= new this();
    const app = this.#instance;
    app.refreshActor({ render: false });
    if ( actor instanceof Actor ) app.actor = actor;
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
    rolls: { template: `${TEMPLATE_PATH}/parts/rolls.hbs`, scrollable: [""] },
    changelog: { template: `${TEMPLATE_PATH}/parts/changelog.hbs`, scrollable: [""] }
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
    spells: { unprepared: false },
    rolls: { mode: "all" }
  };

  /** Ids of combos currently in edit mode. */
  editingCombos = new Set();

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
    if ( render ) this.queueRender(this.partIds);
  }

  /** Ids of all parts, including panels registered by other modules. */
  get partIds() {
    return [...ALL_PARTS, ...registeredPanels().map(p => p.id)];
  }

  /**
   * Queue a debounced re-render of specific parts.
   * @param {string[]} parts
   */
  queueRender(parts=this.partIds) {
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
  _configureRenderParts(options) {
    const parts = super._configureRenderParts(options);
    for ( const panel of registeredPanels() ) {
      parts[panel.id] = {
        template: panel.template,
        scrollable: panel.scrollable,
        classes: panel.classes
      };
    }
    return parts;
  }

  /** @override */
  _getTabsConfig(group) {
    const config = super._getTabsConfig(group);
    if ( group !== "primary" ) return config;
    const external = registeredPanels().map(p => ({ id: p.id, icon: p.icon, label: p.label }));
    return { ...config, tabs: [...config.tabs, ...external] };
  }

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
    if ( partId === "changelog" ) {
      context.changelog = prepareChangelog();
      return context;
    }
    if ( !actor ) return context;
    switch ( partId ) {
      case "header": context.header = prepareHeader(actor); break;
      case "combat":
        context.combat = prepareCombat(actor, this.economy);
        context.combos = prepareCombos(actor, this.editingCombos);
        break;
      case "actions": context.actions = prepareActions(actor, this.filters.actions); break;
      case "spells": context.spells = prepareSpells(actor, this.filters.spells); break;
      case "rolls": context.rolls = prepareResources(actor, this.filters.rolls); break;
      default: {
        const panel = getPanel(partId);
        if ( panel?.prepareContext ) {
          context.panel = (await panel.prepareContext(this, context, options)) ?? context.panel;
        }
      }
    }
    return context;
  }

  /** @override */
  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options);
    this.element.addEventListener("contextmenu", onContextMenu.bind(this));
    this.element.addEventListener("change", onComboFieldChange.bind(this));
    this.applyTheme();
    this.applyTabletMode();
  }

  /** @override */
  _getFrameButtons(options) {
    return [{
      action: "toggleTablet",
      icon: "fa-solid fa-tablet-screen-button",
      label: "PLAYERDASH.Tablet.Toggle"
    }];
  }

  /** Toggle the near-fullscreen tablet layout. */
  async toggleTabletMode() {
    await setSetting(SETTINGS.tabletMode, !getSetting(SETTINGS.tabletMode));
    this.applyTabletMode();
  }

  /** Apply or remove the tablet layout class based on the client setting. */
  applyTabletMode() {
    this.element?.classList.toggle("pd-tablet", getSetting(SETTINGS.tabletMode));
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

    // Extension point: let registered panels and listening modules react to renders.
    for ( const panel of registeredPanels() ) {
      const element = this.element.querySelector(`[data-application-part="${panel.id}"]`);
      if ( element ) panel.onRender?.(this, element);
    }
    Hooks.callAll("dashboard-player.renderPanels", this, this.element, options);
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
      if ( a.isShown(actor) ) a.queueRender(a.partIds);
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
        if ( a?.isShown(actorOf(effect)) ) a.queueRender(a.partIds);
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
      if ( !a?.isShown(token.actor) ) return;
      if ( "delta" in changes ) a.queueRender(a.partIds);
      else if ( ["x", "y", "elevation", "_movementHistory"].some(k => k in changes) ) a.queueRender(["combat"]);
    });

    Hooks.on("controlToken", () => {
      if ( game.user.isGM ) app()?.refreshActor();
    });

    Hooks.on("dnd5e.postUseActivity", activity => {
      const a = app();
      if ( a?.isShown(activity.actor) ) a.markEconomy(activity.activation?.type);
    });

    // Token HUD (right-click on a token): dashboard button at the top of the HUD.
    Hooks.on("renderTokenHUD", (hud, html) => {
      const actor = hud.document?.actor;
      if ( !actor || (!actor.isOwner && !game.user.isGM) ) return;
      const col = html.querySelector(".col.middle");
      if ( !col || col.querySelector(".pd-hud-button") ) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "control-icon pd-hud-button";
      button.dataset.tooltip = localize("PLAYERDASH.Open");
      button.setAttribute("aria-label", localize("PLAYERDASH.Open"));
      button.innerHTML = '<i class="fa-solid fa-gauge-high" inert></i>';
      button.addEventListener("click", () => this.open({ actor }));
      col.prepend(button);
    });

    // Actors sidebar context menu (right-click on a character).
    Hooks.on("getActorContextOptions", (directory, options) => {
      options.push({
        label: "PLAYERDASH.Open",
        icon: "fa-solid fa-gauge-high",
        visible: li => {
          const actor = game.actors.get(li.dataset.entryId);
          return !!actor && (game.user.isGM || actor.isOwner);
        },
        onClick: (event, li) => {
          const actor = game.actors.get(li.dataset.entryId);
          if ( actor ) this.open({ actor });
        }
      });
    });

    // Dashboard button in the character sheet window header.
    Hooks.on("renderApplicationV2", (app, element) => {
      const actor = app.document;
      if ( !(actor instanceof Actor) || actor.type !== "character" ) return;
      if ( !game.user.isGM && !actor.isOwner ) return;
      const header = element.querySelector(".window-header");
      if ( !header || header.querySelector(".pd-sheet-button") ) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "header-control icon fa-solid fa-gauge-high pd-sheet-button";
      const label = game.i18n.localize("PLAYERDASH.Open");
      button.dataset.tooltip = label;
      button.setAttribute("aria-label", label);
      button.addEventListener("click", () => this.open({ actor }));
      header.insertBefore(button, header.querySelector(".close") ?? null);
    });
  }
}
