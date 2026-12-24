import { resolveActor } from "./actor-resolver.mjs";
import { MODULE_ID } from "./constants.mjs";
import PlayerDashboard from "./dashboard-app.mjs";
import { inCombat, resolveMode, setMode } from "./data/mode.mjs";
import { prepareState } from "./data/state.mjs";
import { debugLog, isDebug } from "./debug.mjs";
import { loadLanguage, localize, registerHelpers } from "./i18n.mjs";
import { detectKiosk, enterKiosk, exitKiosk } from "./kiosk.mjs";
import { registerPanel, unregisterPanel } from "./panels.mjs";
import { registerSettings } from "./settings.mjs";

const isSupported = () => game.system?.id === "dnd5e";

Hooks.once("init", () => {
  if ( !isSupported() ) return;

  registerSettings({
    onLanguageChange: () => {
      const app = PlayerDashboard.instance;
      if ( app?.rendered ) app.render({ window: { title: app.title } });
      ui.controls?.render();
    },
    onThemeChange: () => PlayerDashboard.instance?.applyTheme(),
    onTabletChange: () => PlayerDashboard.instance?.applyTabletMode(),
    onModeChange: () => PlayerDashboard.instance?.queueRender(["header"])
  });
  registerHelpers();

  PlayerDashboard.kiosk = detectKiosk();
  if ( PlayerDashboard.kiosk ) document.body.classList.add("pd-kiosk");

  game.keybindings.register(MODULE_ID, "openDashboard", {
    name: "PLAYERDASH.Keybinding.Open",
    hint: "PLAYERDASH.Keybinding.OpenHint",
    editable: [{ key: "KeyD", modifiers: ["Shift"] }],
    onDown: () => {
      PlayerDashboard.toggle();
      return true;
    }
  });

  PlayerDashboard.registerHooks();
});

Hooks.once("ready", async () => {
  if ( !isSupported() ) {
    console.warn(`${MODULE_ID} | This module requires the dnd5e system.`);
    return;
  }
  await loadLanguage();
  const api = {
    open: options => PlayerDashboard.open(options),
    toggle: () => PlayerDashboard.toggle(),
    close: () => PlayerDashboard.instance?.close(),
    registerPanel,
    unregisterPanel,
    render: parts => PlayerDashboard.instance?.queueRender(parts),
    getState: actor => {
      const app = PlayerDashboard.instance;
      actor ??= app?.actor ?? resolveActor();
      return prepareState(actor, app?.isShown(actor) ? app.economy : null);
    },
    getMode: actor => resolveMode(actor ?? PlayerDashboard.instance?.actor ?? resolveActor()).mode,
    setMode,
    get kiosk() {
      return PlayerDashboard.kiosk;
    },
    exitKiosk,
    enterKiosk,
    get debug() {
      return isDebug();
    },
    get app() {
      return PlayerDashboard.instance;
    }
  };
  game.modules.get(MODULE_ID).api = api;
  debugLog("API ready", api);
  Hooks.callAll(`${MODULE_ID}.ready`, api);

  if ( PlayerDashboard.kiosk ) {
    await PlayerDashboard.open(inCombat(resolveActor()) ? { tab: "combat" } : {});
  }
});

Hooks.on("getSceneControlButtons", controls => {
  if ( !isSupported() ) return;
  const tokens = controls.tokens ?? controls.token;
  if ( !tokens?.tools ) return;
  tokens.tools[MODULE_ID] = {
    name: MODULE_ID,
    title: localize("PLAYERDASH.Open"),
    icon: "fa-solid fa-gauge-high",
    order: Object.keys(tokens.tools).length,
    button: true,
    visible: true,
    onChange: () => PlayerDashboard.open()
  };
});

Hooks.on("renderCombatTracker", (app, html) => {
  if ( !isSupported() ) return;
  const root = html instanceof HTMLElement ? html : html?.[0];
  const container = root?.querySelector(".encounter-controls .control-buttons.right");
  if ( !container || container.querySelector(".player-dashboard-open") ) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "inline-control combat-control icon fa-solid fa-gauge-high player-dashboard-open";
  button.dataset.tooltip = localize("PLAYERDASH.Open");
  button.ariaLabel = localize("PLAYERDASH.Open");
  button.addEventListener("click", event => {
    event.preventDefault();
    PlayerDashboard.open({ tab: "combat" });
  });
  const spacer = container.querySelector(".spacer");
  if ( spacer ) spacer.replaceWith(button);
  else container.prepend(button);
});
