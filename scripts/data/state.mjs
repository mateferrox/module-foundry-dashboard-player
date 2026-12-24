import { movementRemaining } from "./combat.mjs";
import { resolveMode } from "./mode.mjs";
import { usesData } from "./utils.mjs";

/**
 * Plain, frozen snapshot of the displayed character's state, shared with external panels so they never need to
 * recompute (and diverge from) what the dashboard shows. Everything is JSON-serializable.
 * @param {Actor|null} actor
 * @param {object} [economy]  The dashboard's local action-economy tracker for the current turn.
 * @returns {Readonly<object>|null}
 */
export function prepareState(actor, economy) {
  if ( !actor ) return null;
  const attr = actor.system.attributes ?? {};
  const { mode, source } = resolveMode(actor);
  const combat = game.combat;
  const isCombatant = !!combat?.combatants.some(c => c.actor?.uuid === actor.uuid);
  const current = combat?.combatant;
  const concentration = actor.concentration ?? { items: new Set(), effects: new Set() };
  const concentrationNames = concentration.items.size
    ? Array.from(concentration.items).map(i => i.name)
    : Array.from(concentration.effects).map(e => e.name);

  const state = {
    actorId: actor.id,
    actorUuid: actor.uuid,
    name: actor.name,
    mode,
    modeSource: source,
    hp: { value: attr.hp?.value ?? 0, max: attr.hp?.max ?? 0, temp: attr.hp?.temp ?? 0 },
    ac: attr.ac?.value ?? 0,
    slots: Object.entries(actor.system.spells ?? {})
      .filter(([, slot]) => (slot?.max ?? 0) > 0)
      .map(([key, slot]) => ({ key, value: slot.value ?? 0, max: slot.max })),
    resources: actor.items.contents
      .filter(i => usesData(i.system.uses))
      .map(i => ({ itemId: i.id, name: i.name, type: i.type, ...usesData(i.system.uses) })),
    economy: {
      action: !!economy?.action,
      bonus: !!economy?.bonus,
      reaction: !!economy?.reaction
    },
    concentration: { active: concentration.effects.size > 0, names: concentrationNames },
    conditions: Array.from(actor.statuses ?? []).sort(),
    combat: {
      active: !!combat,
      started: !!combat?.started,
      round: combat?.round ?? 0,
      isCombatant,
      isMyTurn: !!combat?.started && (current?.actor?.uuid === actor.uuid),
      currentName: (combat?.started && current?.visible) ? current.name : null
    },
    movement: movementRemaining(actor)
  };
  return deepFreeze(state);
}

function deepFreeze(object) {
  for ( const value of Object.values(object) ) {
    if ( value && (typeof value === "object") ) deepFreeze(value);
  }
  return Object.freeze(object);
}
