import { getStatusEffect, signed, usesData } from "./utils.mjs";

function prepareAbilities(actor) {
  return Object.entries(CONFIG.DND5E.abilities).map(([key, config]) => {
    const abl = actor.system.abilities?.[key];
    if ( !abl ) return null;
    return {
      key,
      label: game.i18n.localize(config.label),
      abbr: game.i18n.localize(config.abbreviation ?? key).toUpperCase(),
      value: abl.value,
      mod: signed(abl.mod),
      save: signed(abl.save?.value ?? abl.mod),
      saveProficient: (abl.save?.prof?.multiplier ?? abl.proficient ?? 0) >= 1
    };
  }).filter(Boolean);
}

function proficiencyIcon(multiplier) {
  if ( multiplier >= 2 ) return "expertise";
  if ( multiplier >= 1 ) return "proficient";
  if ( multiplier > 0 ) return "half";
  return "none";
}

function prepareSkills(actor) {
  return Object.entries(actor.system.skills ?? {}).map(([key, skill]) => {
    const config = CONFIG.DND5E.skills[key];
    if ( !config ) return null;
    const ability = CONFIG.DND5E.abilities[skill.ability];
    return {
      key,
      label: game.i18n.localize(config.label),
      ability: game.i18n.localize(ability?.abbreviation ?? skill.ability ?? "").toUpperCase(),
      total: signed(skill.total),
      passive: skill.passive,
      prof: proficiencyIcon(skill.prof?.multiplier ?? skill.value ?? 0)
    };
  }).filter(Boolean).sort((a, b) => a.label.localeCompare(b.label));
}

function prepareTools(actor) {
  const keyLabel = dnd5e.documents?.Trait?.keyLabel;
  return Object.entries(actor.system.tools ?? {}).map(([key, tool]) => ({
    key,
    label: keyLabel?.(key, { trait: "tool" }) ?? key,
    total: signed(tool.total),
    prof: proficiencyIcon(tool.prof?.multiplier ?? tool.value ?? 0)
  })).sort((a, b) => a.label.localeCompare(b.label));
}

function prepareItemResources(actor) {
  return actor.items.contents
    .filter(i => (i.type !== "spell") && (i.type !== "consumable") && usesData(i.system.uses))
    .map(i => ({
      itemId: i.id,
      name: i.name,
      img: i.img,
      uses: usesData(i.system.uses),
      recovery: i.labels?.recovery ?? null
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function prepareConsumables(actor) {
  return (actor.itemTypes.consumable ?? []).map(i => ({
    itemId: i.id,
    name: i.name,
    img: i.img,
    quantity: i.system.quantity ?? 0,
    uses: usesData(i.system.uses),
    usable: !!i.system.activities?.size && ((i.system.quantity ?? 0) > 0)
  })).sort((a, b) => a.name.localeCompare(b.name));
}

function prepareHitDice(actor) {
  const hd = actor.system.attributes?.hd;
  if ( !hd || actor.type !== "character" ) return null;
  const bySize = Object.entries(hd.bySize ?? {}).map(([denomination, count]) => ({
    denomination,
    count,
    disabled: count <= 0
  }));
  return { value: hd.value ?? 0, max: hd.max ?? 0, bySize };
}

function prepareConditions(actor) {
  return Object.entries(CONFIG.DND5E.conditionTypes ?? {})
    .filter(([, c]) => !c.pseudo)
    .map(([id, c]) => {
      const status = getStatusEffect(id);
      if ( !status ) return null;
      return {
        id,
        name: game.i18n.localize(c.name ?? c.label ?? status.name ?? id),
        img: status.img ?? c.img,
        active: actor.statuses.has(id)
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function prepareResources(actor) {
  const isCharacter = actor.type === "character";
  return {
    abilities: prepareAbilities(actor),
    skills: prepareSkills(actor),
    tools: prepareTools(actor),
    resources: prepareItemResources(actor),
    consumables: prepareConsumables(actor),
    hitDice: prepareHitDice(actor),
    conditions: prepareConditions(actor),
    canRest: isCharacter || (actor.type === "npc")
  };
}
