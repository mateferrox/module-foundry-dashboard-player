import { enrichDescription } from "./description.mjs";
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

/** Skills highlighted in each exploration/social focus mode. */
export const SKILL_MODES = {
  combat: ["ath", "acr", "itm"],
  exploration: ["acr", "ath", "ani", "arc", "his", "ins", "inv", "med", "nat", "prc", "slt", "ste", "sur"],
  social: ["dec", "ins", "itm", "prf", "per"]
};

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
      numericTotal: Number(skill.total) || 0,
      passive: skill.passive,
      prof: proficiencyIcon(skill.prof?.multiplier ?? skill.value ?? 0)
    };
  }).filter(Boolean).sort((a, b) => a.label.localeCompare(b.label));
}

/**
 * Build the focus-mode view: filtered skills plus the strongest/weakest picks of the selected set.
 * @param {object[]} skills
 * @param {string} mode  "all" | "combat" | "exploration" | "social"
 */
function prepareSkillFocus(skills, mode) {
  const relevant = (mode === "all") ? skills : skills.filter(s => SKILL_MODES[mode]?.includes(s.key));
  const sorted = [...relevant].sort((a, b) => b.numericTotal - a.numericTotal);
  const pick = list => list.slice(0, 2).map(s => ({ label: s.label, total: s.total }));
  return {
    mode,
    skills: relevant,
    modes: ["all", "combat", "exploration", "social"].map(m => ({
      id: m, label: `PLAYERDASH.Modes.${m}`, active: m === mode
    })),
    strengths: relevant.length ? pick(sorted) : [],
    weaknesses: relevant.length ? pick([...sorted].reverse()) : []
  };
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

async function prepareItemResources(actor, expanded) {
  const items = actor.items.contents
    .filter(i => (i.type !== "spell") && (i.type !== "consumable") && usesData(i.system.uses))
    .sort((a, b) => a.name.localeCompare(b.name));
  const entries = [];
  for ( const i of items ) {
    const isExpanded = expanded.has(i.id);
    entries.push({
      itemId: i.id,
      name: i.name,
      img: i.img,
      uses: usesData(i.system.uses),
      recovery: i.labels?.recovery ?? null,
      expanded: isExpanded,
      description: isExpanded ? await enrichDescription(i) : null
    });
  }
  return entries;
}

async function prepareConsumables(actor, expanded) {
  const entries = [];
  for ( const i of (actor.itemTypes.consumable ?? []).sort((a, b) => a.name.localeCompare(b.name)) ) {
    const isExpanded = expanded.has(i.id);
    entries.push({
      itemId: i.id,
      name: i.name,
      img: i.img,
      quantity: i.system.quantity ?? 0,
      uses: usesData(i.system.uses),
      usable: !!i.system.activities?.size && ((i.system.quantity ?? 0) > 0),
      expanded: isExpanded,
      description: isExpanded ? await enrichDescription(i) : null
    });
  }
  return entries;
}

/**
 * Generic class resource pools (Ki, Sorcery Points, Channel Divinity, Superiority Dice…) a player has configured
 * in the "Resources" box of their character sheet. Only the ones with a label set are shown.
 * @param {Actor} actor
 */
function prepareClassResources(actor) {
  return Object.entries(actor.system.resources ?? {})
    .filter(([, r]) => r.label && r.max)
    .map(([key, r]) => ({
      key,
      label: r.label,
      value: r.value ?? 0,
      max: r.max,
      recovery: [r.sr && "PLAYERDASH.Rolls.ShortRest", r.lr && "PLAYERDASH.Rolls.LongRest"].filter(Boolean)
    }));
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

export async function prepareResources(actor, filters={}, expanded=new Set()) {
  const isCharacter = actor.type === "character";
  const skills = prepareSkills(actor);
  return {
    abilities: prepareAbilities(actor),
    skills,
    skillFocus: prepareSkillFocus(skills, filters.mode ?? "all"),
    tools: prepareTools(actor),
    classResources: prepareClassResources(actor),
    resources: await prepareItemResources(actor, expanded),
    consumables: await prepareConsumables(actor, expanded),
    hitDice: prepareHitDice(actor),
    conditions: prepareConditions(actor),
    canRest: isCharacter || (actor.type === "npc")
  };
}
