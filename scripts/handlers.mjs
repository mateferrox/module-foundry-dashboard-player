import { findToken } from "./actor-resolver.mjs";
import { COMMON_ACTIONS } from "./data/actions.mjs";
import { localize } from "./i18n.mjs";

/*
 * Click handlers for the dashboard. Every handler runs with `this` bound to the PlayerDashboard instance and
 * delegates to the dnd5e system API so that dialogs, consumption, chat cards and other modules' hooks behave
 * exactly as they would from the character sheet.
 */

function ownedActor(app) {
  const actor = app.actor;
  if ( actor?.isOwner ) return actor;
  ui.notifications.warn(localize("PLAYERDASH.Warn.NotOwner"));
  return null;
}

function getItem(actor, target) {
  return actor.items.get(target.closest("[data-item-id]")?.dataset.itemId) ?? null;
}

async function useActivity(event, target) {
  const actor = ownedActor(this);
  if ( !actor ) return;
  const item = getItem(actor, target);
  const activity = item?.system.activities?.get(target.closest("[data-activity-id]")?.dataset.activityId);
  if ( activity ) await activity.use({ event }, { configure: !event.shiftKey });
}

async function useItem(event, target) {
  const actor = ownedActor(this);
  const item = actor && getItem(actor, target);
  if ( item ) await item.use({ event }, { configure: !event.shiftKey });
}

function showItem(event, target) {
  const actor = this.actor;
  const item = actor && getItem(actor, target);
  item?.sheet.render({ force: true });
}

async function postItem(event, target) {
  const actor = ownedActor(this);
  const item = actor && getItem(actor, target);
  if ( item ) await item.displayCard();
}

async function commonAction(event, target) {
  const actor = ownedActor(this);
  const def = COMMON_ACTIONS.find(a => a.id === target.dataset.commonId);
  if ( !actor || !def ) return;
  if ( def.skill ) await actor.rollSkill({ skill: def.skill, event });
  else {
    const title = foundry.utils.escapeHTML(localize(`PLAYERDASH.Common.${def.id}.Label`));
    const hint = foundry.utils.escapeHTML(localize(`PLAYERDASH.Common.${def.id}.Hint`));
    await ChatMessage.implementation.create({
      speaker: ChatMessage.implementation.getSpeaker({ actor }),
      content: `<div class="player-dashboard-chat"><h3>${title}</h3><p>${hint}</p></div>`
    });
  }
  if ( def.status && !actor.statuses.has(def.status) ) await actor.toggleStatusEffect(def.status, { active: true });
  this.markEconomy("action");
}

async function rollInitiative(event) {
  const actor = ownedActor(this);
  if ( actor ) await actor.rollInitiativeDialog({ event });
}

async function endTurn() {
  const combat = game.combat;
  if ( !combat?.started ) return;
  const current = combat.combatant;
  if ( !game.user.isGM && !current?.isOwner ) return;
  if ( current?.actor?.uuid !== this.actor?.uuid ) return;
  await combat.nextTurn();
}

function panToActor() {
  const token = findToken(this.actor);
  if ( !token ) return ui.notifications.info(localize("PLAYERDASH.Warn.NoToken"));
  if ( token.isOwner ) token.control({ releaseOthers: true });
  canvas.animatePan({ ...token.center });
}

function focusCombatant(event, target) {
  const token = canvas.tokens?.get(target.closest("[data-token-id]")?.dataset.tokenId);
  if ( !token?.visible ) return;
  if ( token.isOwner ) token.control({ releaseOthers: true });
  canvas.animatePan({ ...token.center });
}

async function deathSave(event) {
  const actor = ownedActor(this);
  if ( actor ) await actor.rollDeathSave({ event });
}

function toggleEconomy(event, target) {
  this.toggleEconomy(target.dataset.economy);
}

async function spellSlot(event, target) {
  const actor = ownedActor(this);
  if ( !actor ) return;
  const key = target.dataset.slot;
  const slot = actor.system.spells?.[key];
  if ( !slot ) return;
  const index = Number(target.dataset.index);
  const value = slot.value ?? 0;
  const next = Math.clamp(index < value ? value - 1 : value + 1, 0, slot.max);
  await actor.update({ [`system.spells.${key}.value`]: next });
}

async function endConcentration() {
  const actor = ownedActor(this);
  if ( actor ) await actor.endConcentration();
}

async function rollAbility(event, target) {
  const actor = ownedActor(this);
  if ( actor ) await actor.rollAbilityCheck({ ability: target.dataset.ability, event });
}

async function rollSave(event, target) {
  const actor = ownedActor(this);
  if ( actor ) await actor.rollSavingThrow({ ability: target.dataset.ability, event });
}

async function rollSkill(event, target) {
  const actor = ownedActor(this);
  if ( actor ) await actor.rollSkill({ skill: target.dataset.skill, event });
}

async function rollTool(event, target) {
  const actor = ownedActor(this);
  if ( actor ) await actor.rollToolCheck({ tool: target.dataset.tool, event });
}

async function adjustUses(event, target) {
  const actor = ownedActor(this);
  const item = actor && getItem(actor, target);
  const uses = item?.system.uses;
  if ( !uses?.max ) return;
  const delta = Number(target.dataset.delta) || 0;
  const spent = Math.clamp((uses.spent ?? 0) - delta, 0, uses.max);
  await item.update({ "system.uses.spent": spent });
}

async function rollHitDie(event, target) {
  const actor = ownedActor(this);
  if ( actor ) await actor.rollHitDie({ denomination: target.dataset.denomination });
}

async function shortRest() {
  const actor = ownedActor(this);
  if ( actor ) await actor.shortRest();
}

async function longRest() {
  const actor = ownedActor(this);
  if ( actor ) await actor.longRest();
}

async function toggleCondition(event, target) {
  const actor = ownedActor(this);
  if ( actor ) await actor.toggleStatusEffect(target.dataset.conditionId);
}

async function removeCondition(event, target) {
  const actor = ownedActor(this);
  if ( actor ) await decreaseCondition(actor, target.dataset.conditionId);
}

function decreaseCondition(actor, id) {
  if ( id === "exhaustion" ) return actor.toggleStatusEffect(id, { levels: -1 });
  return actor.toggleStatusEffect(id, { active: false });
}

async function toggleInspiration() {
  const actor = ownedActor(this);
  if ( actor ) await actor.update({ "system.attributes.inspiration": !actor.system.attributes.inspiration });
}

function toggleFilter(event, target) {
  const { scope, filter } = target.dataset;
  const filters = this.filters[scope];
  if ( !filters || !(filter in filters) ) return;
  filters[filter] = !filters[filter];
  this.render({ parts: [scope] });
}

function openSheet() {
  this.actor?.sheet.render({ force: true });
}

export const HANDLERS = {
  useActivity, useItem, showItem, postItem, commonAction,
  rollInitiative, endTurn, panToActor, focusCombatant, deathSave, toggleEconomy,
  spellSlot, endConcentration,
  rollAbility, rollSave, rollSkill, rollTool, adjustUses, rollHitDie, shortRest, longRest,
  toggleCondition, removeCondition, toggleInspiration, toggleFilter, openSheet
};

/**
 * Secondary (right-click) interactions, attached manually since ApplicationV2 actions only handle clicks.
 * @this {PlayerDashboard}
 * @param {PointerEvent} event
 */
export async function onContextMenu(event) {
  const actor = this.actor;
  if ( !actor ) return;
  const condition = event.target.closest("[data-condition-id]");
  if ( condition ) {
    event.preventDefault();
    if ( actor.isOwner ) await decreaseCondition(actor, condition.dataset.conditionId);
    return;
  }
  const item = getItem(actor, event.target);
  if ( item ) {
    event.preventDefault();
    item.sheet.render({ force: true });
  }
}
