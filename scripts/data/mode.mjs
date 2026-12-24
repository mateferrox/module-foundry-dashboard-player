import { getSetting, MODES, setSetting, SETTINGS } from "../settings.mjs";

/**
 * Is the actor taking part in a started combat?
 * @param {Actor|null} actor
 */
export function inCombat(actor) {
  const combat = game.combat;
  return !!actor && !!combat?.started && combat.combatants.some(c => c.actor?.uuid === actor.uuid);
}

/**
 * Resolve the dashboard mode. Precedence: mode imposed by the GM > active combat > the player's choice.
 * @param {Actor|null} actor
 * @returns {{mode: string, source: "gm"|"combat"|"user"}}
 */
export function resolveMode(actor) {
  const forced = getSetting(SETTINGS.forcedMode);
  if ( MODES.includes(forced) ) return { mode: forced, source: "gm" };
  if ( inCombat(actor) ) return { mode: "combat", source: "combat" };
  const chosen = getSetting(SETTINGS.mode);
  return { mode: MODES.includes(chosen) ? chosen : "exploration", source: "user" };
}

/**
 * Set the mode. For the GM with `force`, the mode is imposed on every client; `force` with an empty mode releases it.
 * @param {string} mode
 * @param {object} [options]
 * @param {boolean} [options.force=false]
 */
export async function setMode(mode, { force=false }={}) {
  if ( force ) {
    if ( !game.user.isGM ) throw new Error("Only the GM can impose a mode on every client.");
    return setSetting(SETTINGS.forcedMode, MODES.includes(mode) ? mode : "");
  }
  if ( !MODES.includes(mode) ) throw new Error(`Unknown mode "${mode}". Expected one of: ${MODES.join(", ")}.`);
  return setSetting(SETTINGS.mode, mode);
}

/**
 * View data for the header mode selector.
 * @param {Actor|null} actor
 */
export function prepareModeSelector(actor) {
  const { mode, source } = resolveMode(actor);
  const forced = getSetting(SETTINGS.forcedMode);
  return {
    mode,
    source,
    isForced: source === "gm",
    isAuto: source === "combat",
    canForce: game.user.isGM,
    locked: (source === "gm") && !game.user.isGM,
    modes: MODES.map(id => ({ id, label: `PLAYERDASH.Modes.${id}`, active: id === mode, forced: id === forced }))
  };
}
