import { movementData, signed, statusEffectList } from "./utils.mjs";

export function prepareHeader(actor) {
  const attr = actor.system.attributes ?? {};
  const hp = attr.hp ?? {};
  const effectiveMax = Math.max((hp.max ?? 0) + (hp.tempmax ?? 0), 1);
  const hpPct = Math.clamp(Math.round(((hp.value ?? 0) / effectiveMax) * 100), 0, 100);
  const tempPct = Math.clamp(Math.round(((hp.temp ?? 0) / effectiveMax) * 100), 0, 100);

  const statuses = statusEffectList()
    .filter(s => actor.statuses.has(s.id) && (s.id !== CONFIG.specialStatusEffects.CONCENTRATING))
    .map(s => ({
      id: s.id,
      name: game.i18n.localize(s.name ?? s.label ?? s.id),
      img: s.img ?? s.icon,
      level: (s.id === "exhaustion") ? attr.exhaustion : null
    }));

  const concentration = actor.concentration ?? { items: new Set(), effects: new Set() };
  const concentrationNames = Array.from(concentration.items).map(i => i.name);
  if ( !concentrationNames.length && concentration.effects.size ) {
    concentrationNames.push(...Array.from(concentration.effects).map(e => e.name));
  }

  return {
    name: actor.name,
    img: actor.img,
    isCharacter: actor.type === "character",
    hp: {
      value: hp.value ?? 0,
      max: hp.max ?? 0,
      temp: hp.temp ?? 0,
      tempmax: hp.tempmax ?? 0,
      pct: hpPct,
      tempPct,
      tone: hpPct > 50 ? "healthy" : hpPct > 25 ? "wounded" : "critical"
    },
    ac: attr.ac?.value ?? 0,
    speed: movementData(attr.movement),
    initiative: signed(attr.init?.total ?? 0),
    prof: attr.prof ?? 0,
    inspiration: !!attr.inspiration,
    concentration: concentrationNames.length ? concentrationNames.join(", ") : null,
    statuses
  };
}
