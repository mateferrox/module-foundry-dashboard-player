export function signed(value) {
  const n = Number(value) || 0;
  return n >= 0 ? `+${n}` : `−${Math.abs(n)}`;
}

export function statusEffectList() {
  const effects = CONFIG.statusEffects;
  return Array.isArray(effects) ? effects : Object.values(effects ?? {});
}

export function getStatusEffect(id) {
  return statusEffectList().find(s => s.id === id) ?? null;
}

export function pips(value, max) {
  return Array.from({ length: Math.max(max, 0) }, (_, i) => ({ index: i, filled: i < value }));
}

export function usesData(uses) {
  if ( !uses?.max ) return null;
  const max = Number(uses.max) || 0;
  const value = Math.clamp(Number(uses.value) || 0, 0, max);
  return { value, max, empty: value <= 0 };
}

export function movementData(movement={}) {
  const speeds = movement.speeds ?? {};
  const walk = Number(speeds.walk ?? 0) || 0;
  const units = game.i18n.localize(CONFIG.DND5E.movementUnits?.[movement.units]?.abbreviation ?? movement.units ?? "");
  return { walk, units };
}
