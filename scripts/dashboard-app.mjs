import { resolveActor } from "./actor-resolver.mjs";
import { ALL_PARTS, MODULE_ID, TEMPLATE_PATH } from "./constants.mjs";
import { prepareActions } from "./data/actions.mjs";
import { prepareChangelog } from "./data/changelog.mjs";
import { prepareCombat } from "./data/combat.mjs";
import { prepareCombos } from "./data/combos.mjs";
import { prepareHeader } from "./data/header.mjs";
import { prepareInventory } from "./data/inventory.mjs";
import { prepareModeSelector, resolveMode } from "./data/mode.mjs";
import { prepareResources } from "./data/resources.mjs";
import { prepareSpells } from "./data/spells.mjs";
import { prepareState } from "./data/state.mjs";
import { debugLog } from "./debug.mjs";
import { HANDLERS, onComboFieldChange, onContextMenu } from "./handlers.mjs";
import { localize } from "./i18n.mjs";
import { getPanel, panelVisibleIn, slotPanels, tabPanels } from "./panels.mjs";
import { getSetting, MODES, setSetting, SETTINGS } from "./settings.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

const TAB_ICONS = {
  combat: "fa-solid fa-swords",
  actions: "fa-solid fa-hand-fist",
  spells: "fa-solid fa-wand-sparkles",
  inventory: "fa-solid fa-sack",
  rolls: "fa-solid fa-dice-d20",
  changelog: "fa-solid fa-scroll"
};

const EXTERNAL_TEMPLATE = `${TEMPLATE_PATH}/parts/external.hbs`;

export default class PlayerDashboard extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(options={}) {
    const saved = getSetting(SETTINGS.rememberPosition) ? getSetting(SETTINGS.position) : null;
    if ( PlayerDashboard.kiosk ) {
      options = foundry.utils.mergeObject(options, {
        classes: ["pd-kiosk-app"],
        window: { minimizable: false, resizable: false }
      }, { inplace: false });
    }
    else if ( saved && Number.isFinite(saved.left) ) {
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

  /**
   * Kiosk mode: the dashboard is the only thing on screen (tablet second screen). Set once at startup.
   * @type {boolean}
   */
  static kiosk = false;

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
    inventory: { template: `${TEMPLATE_PATH}/parts/inventory.hbs`, scrollable: [""] },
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
    inventory: { equipped: false },
    rolls: { mode: "all" }
  };

  /** Ids of items whose description is expanded inline, instead of requiring a click to post it to chat. */
  expandedDescriptions = new Set();

  /** Ids of combos currently in edit mode. */
  editingCombos = new Set();

  /** Local action-economy tracker for the current turn. */
  economy = { action: false, bonus: false, reaction: false };

  /**
   * Shared state snapshot computed for the latest render (see data/state.mjs).
   * @type {Readonly<object>|null}
   */
  state = null;

  /** Mode resolved during the latest render. */
  #mode = null;

  /** Pending mode transition, detected while preparing the context and announced after rendering. */
  #modeChange = null;

  /** Serialized state of the latest render, to detect changes. */
  #stateKey = null;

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

  /** Ids of all parts, including tab panels registered by other modules. */
  get partIds() {
    return [...ALL_PARTS, ...tabPanels().map(p => p.id)];
  }

  /** Current dashboard mode ("combat" | "exploration" | "social"). */
  get mode() {
    return this.#mode ?? resolveMode(this.actor).mode;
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
    for ( const panel of tabPanels() ) {
      parts[panel.id] = {
        template: panel.template ?? EXTERNAL_TEMPLATE,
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
    const mode = resolveMode(this.actor).mode;
    const external = tabPanels()
      .filter(p => panelVisibleIn(p, mode))
      .map(p => ({ id: p.id, icon: p.icon, label: p.label }));
    return { ...config, tabs: [...config.tabs, ...external] };
  }

  /** @override */
  async _prepareContext(options) {
    const actor = this.actor;
    const { mode } = resolveMode(actor);
    if ( mode !== this.#mode ) {
      this.#modeChange = { mode, previous: this.#mode };
      this.#mode = mode;
      this.filters.rolls.mode = mode;
      // A tab panel hidden in the new mode cannot stay active.
      const active = getPanel(this.tabGroups.primary);
      if ( active && !active.tab && !panelVisibleIn(active, mode) ) this.tabGroups.primary = "combat";
    }
    const context = await super._prepareContext(options);
    for ( const tab of Object.values(context.tabs ?? {}) ) tab.label = localize(tab.label);
    this.state = prepareState(actor, this.economy);
    context.actor = actor;
    context.isGM = game.user.isGM;
    context.isOwner = !!actor?.isOwner;
    context.state = this.state;
    context.mode = mode;
    context.modeSelector = prepareModeSelector(actor);
    context.kiosk = PlayerDashboard.kiosk;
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
      case "actions":
        context.actions = await prepareActions(actor, this.filters.actions, this.expandedDescriptions);
        break;
      case "spells":
        context.spells = await prepareSpells(actor, this.filters.spells, this.expandedDescriptions);
        break;
      case "inventory":
        context.inventory = await prepareInventory(actor, this.filters.inventory, this.expandedDescriptions);
        break;
      case "rolls":
        context.rolls = await prepareResources(actor, this.filters.rolls, this.expandedDescriptions);
        break;
      default: {
        const panel = getPanel(partId);
        context.panelId = partId;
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
  }

  /** @override */
  _getFrameButtons(options) {
    if ( PlayerDashboard.kiosk ) {
      return [{ action: "exitKiosk", icon: "fa-solid fa-right-from-bracket", label: "PLAYERDASH.Tablet.Exit" }];
    }
    return [{
      action: "enterKiosk",
      icon: "fa-solid fa-tablet-screen-button",
      label: "PLAYERDASH.Tablet.Toggle"
    }];
  }

  /** @override */
  async close(options={}) {
    // In kiosk mode the dashboard is the whole screen: it cannot be closed, only exited (see exitKiosk).
    if ( PlayerDashboard.kiosk && !options.kioskExit ) return this;
    return super.close(options);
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

    const mode = this.mode;
    for ( const m of MODES ) this.element.classList.toggle(`pd-mode-${m}`, m === mode);
    const rendered = new Set(options.parts ?? this.partIds);
    debugLog("Rendered parts", [...rendered], { mode, state: this.state });

    // Extension point: render panels registered by other modules.
    await this.#renderExternalPanels(context, options, rendered);
    Hooks.callAll("dashboard-player.renderPanels", this, this.element, options, {
      app: this,
      actor: this.actor,
      state: this.state,
      mode,
      tab: this.tabGroups.primary,
      parts: [...rendered],
      html: this.element
    });

    this.#announceModeChange(rendered);
    this.#announceStateChange();
  }

  /**
   * Fill tab panels that use `render()` and inject slot panels into the host tabs rendered this time.
   * A failing panel is logged and skipped so it never breaks the dashboard.
   */
  async #renderExternalPanels(context, options, rendered) {
    const mode = this.mode;
    for ( const panel of tabPanels() ) {
      if ( !rendered.has(panel.id) ) continue;
      const element = this.element.querySelector(`[data-application-part="${panel.id}"]`);
      if ( !element ) continue;
      await this.#safely(panel, async () => {
        if ( !panel.template ) await this.#fillPanel(panel, element.querySelector(".pd-ext-content") ?? element, null);
        await panel.onRender?.(this, element, this.state);
      });
    }

    for ( const panel of slotPanels() ) {
      if ( !rendered.has(panel.tab) || !panelVisibleIn(panel, mode) || !this.actor ) continue;
      const host = this.element.querySelector(`[data-application-part="${panel.tab}"]`);
      if ( !host ) continue;
      host.querySelector(`:scope > .pd-ext-panel[data-panel-id="${CSS.escape(panel.id)}"]`)?.remove();
      const wrapper = document.createElement("section");
      wrapper.className = ["pd-ext-panel", `pd-ext-${panel.position}`, ...Object.keys(panel.classes ?? {})].join(" ");
      wrapper.dataset.panelId = panel.id;
      if ( panel.position === "bottom" ) host.append(wrapper);
      else host.prepend(wrapper);
      await this.#safely(panel, async () => {
        const panelData = panel.prepareContext ? await panel.prepareContext(this, context, options) : undefined;
        await this.#fillPanel(panel, wrapper, panelData, context);
        await panel.onRender?.(this, wrapper, this.state);
      });
    }
  }

  /** Render a panel's content into a container, from its `render()` function or its template. */
  async #fillPanel(panel, container, panelData, context={}) {
    let content;
    if ( panel.render ) content = await panel.render(this.actor, this.state, this);
    else {
      content = await foundry.applications.handlebars.renderTemplate(panel.template, {
        ...context, actor: this.actor, state: this.state, mode: this.mode, panel: panelData
      });
    }
    if ( content instanceof Node ) container.replaceChildren(content);
    else if ( typeof content === "string" ) container.innerHTML = content;
  }

  async #safely(panel, fn) {
    try {
      await fn();
    } catch(err) {
      console.error(`${MODULE_ID} | Panel "${panel.id}" failed to render`, err);
    }
  }

  /** Fire `dashboard-player.modeChanged` and refresh the parts that depend on the mode. */
  #announceModeChange(rendered) {
    const change = this.#modeChange;
    this.#modeChange = null;
    if ( !change || (change.previous === null) ) return;
    debugLog("Mode changed", change);
    if ( PlayerDashboard.kiosk && (change.mode === "combat") ) this.changeTab("combat", "primary");
    const missing = this.partIds.filter(p => !rendered.has(p));
    if ( missing.length ) this.queueRender(missing);
    Hooks.callAll("dashboard-player.modeChanged", change.mode, change.previous, this);
  }

  /** Fire `dashboard-player.stateChanged` when the shared state differs from the previous render. */
  #announceStateChange() {
    const key = JSON.stringify(this.state);
    if ( key === this.#stateKey ) return;
    const previous = this.#stateKey ? JSON.parse(this.#stateKey) : null;
    this.#stateKey = key;
    debugLog("State changed", this.state);
    Hooks.callAll("dashboard-player.stateChanged", this.state, previous, this);
  }

  /** @override */
  setPosition(position) {
    const result = super.setPosition(position);
    this.#savePosition();
    return result;
  }

  #savePosition = foundry.utils.debounce(() => {
    if ( PlayerDashboard.kiosk || !getSetting(SETTINGS.rememberPosition) || !this.rendered ) return;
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
        if ( a?.isShown(item.parent) ) a.queueRender(["header", "actions", "spells", "inventory", "rolls"]);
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
