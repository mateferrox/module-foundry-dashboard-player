import { pips } from "./utils.mjs";

const HEALTH_STATES = [
  { min: 1, key: "Unharmed", tone: "healthy" },
  { min: 0.5, key: "Injured", tone: "wounded" },
  { min: 0.01, key: "Bloodied", tone: "critical" },
  { min: -Infinity, key: "Down", tone: "down" }
];

function healthOf(combatant) {
  const hp = combatant.actor?.system.attributes?.hp;
  if ( !hp?.max ) return null;
  const canSeeNumbers = combatant.actor.testUserPermission(game.user, "OBSERVER");
  const ratio = (hp.value ?? 0) / hp.max;
  const state = HEALTH_STATES.find(s => ratio >= s.min);
  return {
    numbers: canSeeNumbers ? `${hp.value}/${hp.max}` : null,
    label: `PLAYERDASH.Combat.Health.${state.key}`,
    tone: state.tone
  };
}

/**
 * Prepare the combat overview for the displayed actor.
 * @param {Actor} actor
 * @param {object} economy  Local action-economy state kept by the dashboard.
 */
export function prepareCombat(actor, economy) {
  const combat = game.combat;
  const attr = actor.system.attributes ?? {};
  const death = attr.death ?? {};
  const isDying = (actor.type === "character") && ((attr.hp?.value ?? 1) <= 0);
  const deathSaves = isDying ? {
    success: pips(death.success ?? 0, 3),
    failure: pips(death.failure ?? 0, 3)
  } : null;

  if ( !combat ) return { hasCombat: false, deathSaves };

  const mine = combat.combatants.filter(c => c.actor?.uuid === actor.uuid);
  const current = combat.combatant;
  const isMyTurn = combat.started && !!current && (current.actor?.uuid === actor.uuid);
  const needsInitiative = !mine.length || mine.some(c => c.initiative === null);

  const turns = combat.turns.filter(c => c.visible).map(c => ({
    id: c.id,
    tokenId: c.tokenId,
    name: c.name,
    img: c.img || c.token?.texture?.src || c.actor?.img,
    initiative: c.initiative ?? "—",
    hasInitiative: c.initiative !== null,
    active: combat.started && (c.id === current?.id),
    mine: c.actor?.uuid === actor.uuid,
    owned: c.isOwner,
    defeated: c.isDefeated,
    hidden: c.hidden,
    health: healthOf(c)
  }));

  return {
    hasCombat: true,
    started: combat.started,
    round: combat.round,
    isMyTurn,
    isCombatant: mine.length > 0,
    needsInitiative,
    canEndTurn: isMyTurn && (game.user.isGM || current.isOwner),
    currentName: current?.visible ? current.name : null,
    turns,
    deathSaves,
    economy: ["action", "bonus", "reaction"].map(type => ({
      type,
      used: !!economy?.[type],
      label: `PLAYERDASH.Economy.${type}`
    }))
  };
}
