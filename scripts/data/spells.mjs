import { enrichDescription } from "./description.mjs";
import { pips, signed, usesData } from "./utils.mjs";

function slotLabel(key, slot) {
  const match = key.match(/^spell(\d)$/);
  if ( match ) return game.i18n.localize(CONFIG.DND5E.spellLevels?.[match[1]] ?? key);
  const method = CONFIG.DND5E.spellcasting?.[key];
  const name = game.i18n.localize(method?.label ?? key);
  return slot.level ? `${name} (${game.i18n.localize(CONFIG.DND5E.spellLevels?.[slot.level] ?? slot.level)})` : name;
}

function isAvailable(spell) {
  const { level, prepared } = spell.system;
  if ( !level || !spell.system.canPrepare ) return true;
  return (prepared ?? 0) >= 1;
}

/**
 * Prepare spell slots and castable spells grouped by level.
 * @param {Actor} actor
 * @param {{unprepared: boolean}} filters
 * @param {Set<string>} [expanded]  Ids of spells whose description is shown inline instead of posted to chat.
 */
export async function prepareSpells(actor, filters, expanded=new Set()) {
  const spellsData = actor.system.spells ?? {};
  const slots = Object.entries(spellsData)
    .filter(([, slot]) => (slot?.max ?? 0) > 0)
    .map(([key, slot]) => ({
      key,
      label: slotLabel(key, slot),
      value: slot.value ?? 0,
      max: slot.max,
      pips: pips(slot.value ?? 0, slot.max)
    }));

  const levels = new Map();
  for ( const spell of actor.itemTypes.spell ?? [] ) {
    const available = isAvailable(spell);
    if ( !available && !filters.unprepared ) continue;
    const level = spell.system.level ?? 0;
    if ( !levels.has(level) ) levels.set(level, []);
    const props = spell.system.properties ?? new Set();
    const method = spell.system.method;
    const isExpanded = expanded.has(spell.id);
    levels.get(level).push({
      itemId: spell.id,
      name: spell.name,
      img: spell.img,
      available,
      concentration: props.has("concentration"),
      ritual: props.has("ritual"),
      components: spell.labels?.components?.vsm ?? "",
      activation: spell.labels?.activation ?? "",
      method: (method && !["spell", "pact"].includes(method))
        ? game.i18n.localize(CONFIG.DND5E.spellcasting?.[method]?.label ?? method) : null,
      uses: usesData(spell.system.uses),
      damage: (spell.labels?.damages ?? []).map(d => d.label ?? d.formula).filter(Boolean).join(", ") || null,
      save: spell.system.activities?.find(a => a.labels?.save)?.labels.save ?? null,
      expanded: isExpanded,
      description: isExpanded ? await enrichDescription(spell) : null
    });
  }

  const groups = Array.from(levels.entries())
    .sort(([a], [b]) => a - b)
    .map(([level, spells]) => ({
      level,
      label: game.i18n.localize(CONFIG.DND5E.spellLevels?.[level] ?? String(level)),
      spells: spells.sort((a, b) => a.name.localeCompare(b.name))
    }));

  const spellAttr = actor.system.attributes?.spell ?? {};
  const concentration = actor.concentration ?? { items: new Set(), effects: new Set() };

  return {
    filters,
    hasSpells: groups.length > 0 || slots.length > 0,
    slots,
    groups,
    dc: spellAttr.dc ?? null,
    attack: spellAttr.attack !== undefined ? signed(spellAttr.attack) : null,
    ability: spellAttr.abilityLabel ?? "",
    concentration: concentration.effects.size ? {
      names: Array.from(concentration.items).map(i => i.name).join(", ")
        || Array.from(concentration.effects).map(e => e.name).join(", ")
    } : null
  };
}
