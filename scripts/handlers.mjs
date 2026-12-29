import { MODULE_ID } from "./constants.mjs";
import { findToken } from "./actor-resolver.mjs";
import { COMMON_ACTIONS } from "./data/actions.mjs";
import { getCombos } from "./data/combos.mjs";
import { resolveMode, setMode as applyMode } from "./data/mode.mjs";
import { localize } from "./i18n.mjs";
import { enterKiosk as startKiosk, exitKiosk as leaveKiosk } from "./kiosk.mjs";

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

/** Expand or collapse an item's description inline, instead of requiring a click to post it to chat. */
function toggleDescription(event, target) {
  const id = target.closest("[data-item-id]")?.dataset.itemId;
  if ( !id ) return;
  if ( this.expandedDescriptions.has(id) ) this.expandedDescriptions.delete(id);
  else this.expandedDescriptions.add(id);
  const part = target.closest("[data-application-part]")?.dataset.applicationPart;
  this.render({ parts: part ? [part] : undefined });
}

async function toggleEquipped(event, target) {
  const actor = ownedActor(this);
  const item = actor && getItem(actor, target);
  if ( item && ("equipped" in item.system) ) await item.update({ "system.equipped": !item.system.equipped });
}

/** +/- a class resource pool (Ki, Sorcery Points, Channel Divinity…) configured in the actor's Resources box. */
async function adjustResource(event, target) {
  const actor = ownedActor(this);
  if ( !actor ) return;
  const key = target.dataset.resource;
  const resource = actor.system.resources?.[key];
  if ( !resource ) return;
  const delta = Number(target.dataset.delta) || 0;
  const value = Math.clamp((resource.value ?? 0) + delta, 0, resource.max ?? 0);
  await actor.update({ [`system.resources.${key}.value`]: value });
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

function setRollMode(event, target) {
  this.filters.rolls.mode = target.dataset.mode;
  this.render({ parts: ["rolls"] });
}

async function setMode(event, target) {
  const mode = target.dataset.mode;
  const { source } = resolveMode(this.actor);
  if ( source === "gm" ) {
    if ( !game.user.isGM ) return ui.notifications.info(localize("PLAYERDASH.Mode.LockedByGM"));
    return applyMode(mode, { force: true });
  }
  await applyMode(mode);
}

async function toggleForceMode() {
  if ( !game.user.isGM ) return;
  const { mode, source } = resolveMode(this.actor);
  await applyMode(source === "gm" ? "" : mode, { force: true });
}

function exitKiosk() {
  return leaveKiosk();
}

function enterKiosk() {
  return startKiosk();
}

function openSheet() {
  this.actor?.sheet.render({ force: true });
}

/* ---------------------------------------------------------------------------
 * Combos — per-actor prepared sequences stored in the "combos" flag.
 * ------------------------------------------------------------------------ */

async function updateCombos(actor, mutate) {
  const combos = foundry.utils.deepClone(getCombos(actor));
  mutate(combos);
  await actor.update({ [`flags.${MODULE_ID}.combos`]: combos });
}

async function comboAdd() {
  const actor = ownedActor(this);
  if ( !actor ) return;
  await updateCombos(actor, combos => {
    combos.push({ id: foundry.utils.randomID(), name: localize("PLAYERDASH.Combos.NewName"), steps: [] });
  });
}

async function comboDelete(event, target) {
  const actor = ownedActor(this);
  const id = target.closest("[data-combo-id]")?.dataset.comboId;
  if ( !actor || !id ) return;
  await updateCombos(actor, combos => {
    const index = combos.findIndex(c => c.id === id);
    if ( index >= 0 ) combos.splice(index, 1);
  });
  this.editingCombos.delete(id);
}

function comboToggleEdit(event, target) {
  const id = target.closest("[data-combo-id]")?.dataset.comboId;
  if ( !id ) return;
  if ( this.editingCombos.has(id) ) this.editingCombos.delete(id);
  else this.editingCombos.add(id);
  this.render({ parts: ["combat"] });
}

async function comboAddStep(event, target) {
  const actor = ownedActor(this);
  const id = target.closest("[data-combo-id]")?.dataset.comboId;
  if ( !actor || !id ) return;
  await updateCombos(actor, combos => {
    combos.find(c => c.id === id)?.steps.push({
      id: foundry.utils.randomID(), itemId: "", activityId: "", label: ""
    });
  });
}

async function comboDeleteStep(event, target) {
  const actor = ownedActor(this);
  const { comboId, stepId } = target.closest("[data-step-id]")?.dataset ?? {};
  if ( !actor || !stepId ) return;
  await updateCombos(actor, combos => {
    const combo = combos.find(c => c.id === comboId);
    const index = combo?.steps.findIndex(s => s.id === stepId);
    if ( index >= 0 ) combo.steps.splice(index, 1);
  });
}

async function comboMoveStep(event, target) {
  const actor = ownedActor(this);
  const { comboId, stepId, direction } = target.dataset;
  const delta = Number(direction) || 0;
  if ( !actor || !stepId || !delta ) return;
  await updateCombos(actor, combos => {
    const combo = combos.find(c => c.id === comboId);
    const index = combo?.steps.findIndex(s => s.id === stepId);
    const dest = index + delta;
    if ( index < 0 || dest < 0 || dest >= combo.steps.length ) return;
    combo.steps.splice(dest, 0, combo.steps.splice(index, 1)[0]);
  });
}

async function comboStepUse(event, target) {
  const actor = ownedActor(this);
  const { comboId, stepId } = target.closest("[data-step-id]")?.dataset ?? {};
  const step = actor && getCombos(actor).find(c => c.id === comboId)?.steps.find(s => s.id === stepId);
  if ( !step ) return;
  if ( step.itemId && step.activityId ) {
    const activity = actor.items.get(step.itemId)?.system.activities?.get(step.activityId);
    if ( activity ) return activity.use({ event }, { configure: !event.shiftKey });
    ui.notifications.warn(localize("PLAYERDASH.Combos.MissingActivity"));
    return;
  }
  const label = foundry.utils.escapeHTML(step.label || localize("PLAYERDASH.Combos.UnnamedStep"));
  await ChatMessage.implementation.create({
    speaker: ChatMessage.implementation.getSpeaker({ actor }),
    content: `<div class="player-dashboard-chat"><p><em>${label}</em></p></div>`
  });
}

/**
 * Delegated "change" listener for combo editor fields. Bound once on first render.
 * @this {PlayerDashboard}
 */
export async function onComboFieldChange(event) {
  const { comboField, comboId, stepId } = event.target.dataset;
  const actor = this.actor;
  if ( !comboField || !actor?.isOwner ) return;
  const value = event.target.value;
  await updateCombos(actor, combos => {
    const combo = combos.find(c => c.id === comboId);
    if ( !combo ) return;
    const step = stepId ? combo.steps.find(s => s.id === stepId) : null;
    switch ( comboField ) {
      case "name": combo.name = value.trim() || combo.name; break;
      case "step-label": if ( step ) step.label = value.trim(); break;
      case "step-activity": {
        if ( !step ) break;
        if ( value === "custom" ) {
          step.itemId = step.activityId = "";
        } else {
          const [itemId, activityId] = value.split("|");
          const item = actor.items.get(itemId);
          const activity = item?.system.activities?.get(activityId);
          if ( activity ) {
            step.itemId = itemId;
            step.activityId = activityId;
            step.label = `${item.name} — ${activity.name}`;
          }
        }
        break;
      }
    }
  });
}

export const HANDLERS = {
  useActivity, useItem, showItem, postItem, toggleDescription, commonAction,
  rollInitiative, endTurn, panToActor, focusCombatant, deathSave, toggleEconomy,
  spellSlot, endConcentration,
  rollAbility, rollSave, rollSkill, rollTool, adjustUses, adjustResource, rollHitDie, shortRest, longRest,
  toggleCondition, removeCondition, toggleInspiration, toggleEquipped, toggleFilter, setRollMode, openSheet,
  setMode, toggleForceMode, exitKiosk, enterKiosk,
  comboAdd, comboDelete, comboToggleEdit, comboAddStep, comboDeleteStep, comboMoveStep, comboStepUse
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
