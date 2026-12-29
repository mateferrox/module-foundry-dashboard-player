import { enrichDescription } from "./description.mjs";
import { usesData } from "./utils.mjs";

/** Physical items shown in the inventory, in display order. */
const INVENTORY_TYPES = ["weapon", "equipment", "tool", "consumable", "loot", "container", "backpack"];

function rarityLabel(item) {
  const key = item.system.rarity;
  return key ? (CONFIG.DND5E.itemRarity?.[key] ?? null) : null;
}

function attunementLabel(item) {
  const required = item.system.attunement;
  if ( !required ) return null;
  return item.system.attuned ? "DND5E.AttunementAttuned" : (CONFIG.DND5E.attunementTypes?.[required] ?? null);
}

async function prepareEntry(item, expanded) {
  const isExpanded = expanded.has(item.id);
  return {
    itemId: item.id,
    name: item.name,
    img: item.img,
    quantity: ("quantity" in item.system) ? (item.system.quantity ?? 0) : null,
    weight: item.system.weight?.value ?? null,
    equippable: "equipped" in item.system,
    equipped: !!item.system.equipped,
    rarity: rarityLabel(item),
    attunement: attunementLabel(item),
    identified: item.system.identified !== false,
    usable: !!item.system.activities?.size,
    uses: usesData(item.system.uses),
    expanded: isExpanded,
    description: isExpanded ? await enrichDescription(item) : null
  };
}

/**
 * Prepare the inventory (physical items) and features/traits (feats without a dedicated tab) so the dashboard
 * covers everything the paper/digital character sheet shows, not just the clickable activities.
 * @param {Actor} actor
 * @param {{equipped: boolean}} filters
 * @param {Set<string>} [expanded]  Ids of items whose description is shown inline.
 */
export async function prepareInventory(actor, filters, expanded=new Set()) {
  const groups = [];
  for ( const type of INVENTORY_TYPES ) {
    const items = (actor.itemTypes[type] ?? [])
      .filter(i => !filters.equipped || !("equipped" in i.system) || i.system.equipped)
      .sort((a, b) => a.name.localeCompare(b.name));
    if ( !items.length ) continue;
    const entries = [];
    for ( const item of items ) entries.push(await prepareEntry(item, expanded));
    groups.push({ type, label: CONFIG.Item.typeLabels?.[type] ?? type, entries });
  }

  const features = (actor.itemTypes.feat ?? []).sort((a, b) => a.name.localeCompare(b.name));
  const featureEntries = [];
  for ( const item of features ) {
    const isExpanded = expanded.has(item.id);
    const source = item.system.type?.value;
    featureEntries.push({
      itemId: item.id,
      name: item.name,
      img: item.img,
      source: source ? (CONFIG.DND5E.featureTypes?.[source]?.label ?? null) : null,
      usable: !!item.system.activities?.size,
      uses: usesData(item.system.uses),
      expanded: isExpanded,
      description: isExpanded ? await enrichDescription(item) : null
    });
  }

  const encumbrance = actor.system.attributes?.encumbrance;
  const currency = actor.system.currency ?? null;

  return {
    filters,
    groups,
    isEmpty: !groups.length,
    features: featureEntries,
    encumbrance: encumbrance ? {
      value: Math.round((encumbrance.value ?? 0) * 10) / 10,
      max: encumbrance.max ?? null,
      pct: encumbrance.max ? Math.clamp(Math.round((encumbrance.value / encumbrance.max) * 100), 0, 100) : 0
    } : null,
    currency: currency ? Object.entries(CONFIG.DND5E.currencies ?? {}).map(([key, config]) => ({
      key,
      abbr: game.i18n.localize(config.abbreviation ?? key),
      value: currency[key] ?? 0
    })) : []
  };
}
