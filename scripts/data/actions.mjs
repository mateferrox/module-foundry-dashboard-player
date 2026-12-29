import { ACTIVATION_GROUPS } from "../constants.mjs";
import { enrichDescription } from "./description.mjs";
import { usesData } from "./utils.mjs";

const EXCLUDED_ITEM_TYPES = new Set(["spell", "class", "subclass", "background", "race", "species", "container", "loot"]);

/** Basic actions every creature can take, posted to chat or resolved with a skill check. */
export const COMMON_ACTIONS = [
  { id: "dash", icon: "fa-solid fa-person-running" },
  { id: "disengage", icon: "fa-solid fa-person-walking-arrow-loop-left" },
  { id: "dodge", icon: "fa-solid fa-shield-halved", status: "dodging" },
  { id: "help", icon: "fa-solid fa-hands-helping" },
  { id: "hide", icon: "fa-solid fa-user-ninja", skill: "ste" },
  { id: "search", icon: "fa-solid fa-magnifying-glass", skill: "prc" },
  { id: "ready", icon: "fa-solid fa-hourglass-half" }
];

function activationGroup(activity) {
  const type = activity.activation?.type;
  return ["action", "bonus", "reaction"].includes(type) ? type : "other";
}

function describeActivity(activity) {
  const labels = activity.labels ?? {};
  const damage = (labels.damage ?? []).map(d => d.label ?? d.formula).filter(Boolean).join(", ");
  return {
    typeLabel: activity.metadata?.title ? game.i18n.localize(activity.metadata.title) : activity.type,
    toHit: labels.toHit ?? null,
    save: labels.save ?? null,
    damage: damage || null,
    range: labels.range ?? null
  };
}

/**
 * Collect usable activities from the actor's items, grouped by activation type.
 * @param {Actor} actor
 * @param {{equipped: boolean, available: boolean}} filters
 * @param {Set<string>} [expanded]  Ids of items whose description is shown inline instead of posted to chat.
 */
export async function prepareActions(actor, filters, expanded=new Set()) {
  const groups = Object.fromEntries(ACTIVATION_GROUPS.map(g => [g, []]));
  const items = actor.items.contents
    .filter(i => !EXCLUDED_ITEM_TYPES.has(i.type) && i.system.activities?.size)
    .sort((a, b) => (a.sort - b.sort) || a.name.localeCompare(b.name));

  for ( const item of items ) {
    const equippable = "equipped" in item.system;
    const equipped = !equippable || !!item.system.equipped;
    if ( filters.equipped && !equipped ) continue;

    const isExpanded = expanded.has(item.id);
    const description = isExpanded ? await enrichDescription(item) : null;
    const activities = item.system.activities.filter(a => ("activation" in a) && !a.isHidden);
    for ( const activity of activities ) {
      const uses = usesData(activity.uses?.max ? activity.uses : item.system.uses);
      const quantity = item.type === "consumable" ? (item.system.quantity ?? 0) : null;
      const unavailable = !activity.canUse || !!uses?.empty || (quantity === 0);
      if ( filters.available && unavailable ) continue;
      groups[activationGroup(activity)].push({
        itemId: item.id,
        activityId: activity.id,
        name: item.name,
        subtitle: (activities.length > 1) || (activity.name !== item.name) ? activity.name : null,
        img: activity.img || item.img,
        equipped,
        quantity,
        uses,
        unavailable,
        expanded: isExpanded,
        description,
        ...describeActivity(activity)
      });
    }
  }

  return {
    filters,
    common: COMMON_ACTIONS.map(a => ({ ...a, label: `PLAYERDASH.Common.${a.id}.Label`, hint: `PLAYERDASH.Common.${a.id}.Hint` })),
    groups: ACTIVATION_GROUPS.map(key => ({
      key,
      label: `PLAYERDASH.Economy.${key}`,
      entries: groups[key]
    })).filter(g => g.entries.length),
    isEmpty: ACTIVATION_GROUPS.every(k => !groups[k].length)
  };
}
