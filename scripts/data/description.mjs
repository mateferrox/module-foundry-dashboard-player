/**
 * Enriched HTML description for an item, computed lazily — only called for items the player has expanded in the
 * dashboard, since enrichment (resolving @UUID links, rolls, etc.) is too costly to run for every item on every
 * render.
 * @param {Item} item
 * @returns {Promise<string|null>}
 */
export async function enrichDescription(item) {
  const value = item?.system.description?.value;
  if ( !value ) return null;
  return TextEditor.implementation.enrichHTML(value, {
    secrets: item.isOwner,
    relativeTo: item,
    rollData: item.getRollData?.() ?? {}
  });
}
