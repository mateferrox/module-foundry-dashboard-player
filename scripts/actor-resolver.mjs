/**
 * Determine which actor the current user should see in the dashboard.
 * Players only ever see their own character; the GM follows the selected token.
 * @returns {Actor|null}
 */
export function resolveActor() {
  const user = game.user;
  if ( user.isGM ) return canvas?.tokens?.controlled?.[0]?.actor ?? user.character ?? null;
  if ( user.character?.isOwner ) return user.character;
  return game.actors.find(a => (a.type === "character") && a.isOwner) ?? null;
}

/**
 * Find the token representing an actor on the current scene.
 * @param {Actor} actor
 * @returns {Token|null}
 */
export function findToken(actor) {
  if ( !actor ) return null;
  return actor.token?.object ?? actor.getActiveTokens(true)[0] ?? null;
}
