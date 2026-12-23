import { MODULE_ID } from "../constants.mjs";

/**
 * Prepared opening combos, stored per-actor in the `combos` flag.
 * Shape: [{ id, name, steps: [{ id, itemId, activityId, label }] }]
 */

export function getCombos(actor) {
  return actor.getFlag(MODULE_ID, "combos") ?? [];
}

export function saveCombos(actor, combos) {
  return actor.setFlag(MODULE_ID, "combos", combos);
}

/**
 * All activities usable on the actor, for the step editor's activity picker.
 * @param {Actor} actor
 */
export function activityChoices(actor) {
  const choices = [];
  for ( const item of actor.items.contents ) {
    for ( const activity of item.system.activities ?? [] ) {
      if ( activity.isHidden ) continue;
      choices.push({
        itemId: item.id,
        activityId: activity.id,
        label: `${item.name} — ${activity.name}`,
        activation: activity.activation?.type ?? null
      });
    }
  }
  return choices.sort((a, b) => a.label.localeCompare(b.label));
}

/**
 * Prepare combos for the combat panel.
 * @param {Actor} actor
 * @param {Set<string>} editing  Ids of combos currently in edit mode.
 */
export function prepareCombos(actor, editing) {
  const combos = getCombos(actor).map(combo => ({
    ...combo,
    editing: editing.has(combo.id),
    steps: (combo.steps ?? []).map((step, index) => ({
      ...step,
      index,
      num: index + 1,
      linked: !!(step.itemId && step.activityId)
    }))
  }));
  return {
    combos,
    choices: editing.size ? activityChoices(actor) : []
  };
}
