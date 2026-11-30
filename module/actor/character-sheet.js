import { restrictedRows,restrictedInstall,restrictedUse,restrictedReset,corruptionEvent,bargain,threshold } from "../gio-corruption.js";
import { stabiliseTest } from "../gio-trauma-controls.js";
import { implantRows,installImplant,removeImplant,contextualTest,medicalHeal,catchUp } from "../gio-operations.js";
import { traitRows, selectTrait, manualUse, resetTraits, slots, ownedTraits } from "../gio-traits.js";
import { nopeShowAd } from "../corpcomm/ad-bot.js";
import { testAgility, testKnowledge, testPresence, testStrength, testToughness } from "./ability-tests.js";
import { CYActorSheet } from "./actor-sheet.js";
import { rollUseApp } from "./apps.js";
import { showGlitchesHelp } from "./glitches.js";
import { rollLevelUp } from "./level-up.js";
import { rollUseNano } from "./nanos.js";
import { uiSuccess } from "../sound.js";
import { byName } from "../utils.js";
import { CY } from "../config.js";


export class CYCharacterSheet extends CYActorSheet {
  /** @override */
  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["cy", "sheet", "actor", "character", "gio-redesign"],
      template: "systems/cy-borg/templates/actor/character-sheet.html",
      // width: 411,
      // height: 900,
      width: 1100,
      height: 720,
      tabs: [
        {
          navSelector: ".sheet-tabs",
          contentSelector: ".sheet-body",
          initial: "combat",
        },
      ],
      dragDrop: [{ dragSelector: ".item-list .item", dropSelector: null }],
    });
  }

  /** @override */
  async getData() {
    const superData = await super.getData();
    // TODO: move this to prepareItems?
    superData.data.items.forEach(item => {
      item.system.equippable = (
        item.type == CONFIG.CY.itemTypes.armor || 
        item.type == CONFIG.CY.itemTypes.weapon || 
        item.system.cybertech);
      item.system.equippedClass = item.system.equipped ? "equipped" : "unequipped";
      });
    superData.data.system.armor = superData.data.items
      .filter(item => item.type === CONFIG.CY.itemTypes.armor && item.system.equipped)
      .sort(byName);
    superData.data.system.equipment = superData.data.items
      .filter(item => {
        return (
          (item.type === CONFIG.CY.itemTypes.equipment && (!item.system.cybertech || !item.system.equipped)) ||
          (item.type === CONFIG.CY.itemTypes.armor && !item.system.equipped) || 
          (item.type === CONFIG.CY.itemTypes.weapon && !item.system.equipped)
          );
      })
      .sort(byName);
      superData.data.system.cybertech = superData.data.items
      .filter(item => {
        return (
          item.type === CONFIG.CY.itemTypes.equipment &&
          item.system.cybertech && 
          item.system.equipped);
      })
      .sort(byName);      
    superData.data.system.weapons = superData.data.items
      .filter((item) => item.type === CONFIG.CY.itemTypes.weapon && item.system.equipped)
      .sort(byName);
    superData.data.system.class = superData.data.items
      .filter(item => item.type === CONFIG.CY.itemTypes.class)
      .pop();
    superData.data.system.feats = superData.data.items
      .filter(item => item.type === CONFIG.CY.itemTypes.feat)
      .sort(byName);
    superData.data.system.infestations = superData.data.items
      .filter(item => item.type === CONFIG.CY.itemTypes.infestation)
      .sort(byName);
    superData.data.system.nanoPowers = superData.data.items
      .filter(item => item.type === CONFIG.CY.itemTypes.nanoPower)
      .sort(byName);
    superData.data.system.cyberdecks = superData.data.items
      .filter((item) => item.type === CONFIG.CY.itemTypes.cyberdeck)
      .sort(byName);
    superData.data.system.unslottedApps = superData.data.items
      .filter(item => item.type === CONFIG.CY.itemTypes.app)
      .filter(item => !item.system.cyberdeckId)
      .sort(byName);
    superData.data.system.encumberedClass = this.actor.isEncumbered ? "encumbered": "";
    superData.gioRestricted=restrictedRows(this.actor);
    superData.gioImplants=implantRows(this.actor);
    superData.gioTraits = traitRows(this.actor);
    superData.gioTraitSlots = slots(this.actor.system.level)-ownedTraits(this.actor).length;
    superData.gioOwner = this.actor.isOwner;
    superData.gioGM = game.user.isGM && this.actor.isOwner;
    superData.gioLevel = this.actor.system.level ?? 1;
    superData.gioCorruption = this.actor.system.corruption ?? 0;
    superData.gioStage = ["Uninfected","Whisper","Mark","Connection","Intrusion","Vessel","Threshold"][superData.gioCorruption] ?? "Unknown";
    superData.gioCorruptionSegments=Array.from({length:6},(_,i)=>({number:i+1,filled:i<superData.gioCorruption}));
    superData.gioHistory=(this.actor.getFlag(game.system.id,"corruptionHistory")??[]).slice(-10).reverse();
    superData.gioTrauma = this.actor.system.traumaState ?? "none";
    return superData;
  }

  /** @override */
  activateListeners(html) {
    super.activateListeners(html);
    if(game.user.isGM&&this.actor.isOwner)html.find(".gio-corruption-action").on("click",async e=>{e.preventDefault();const k=e.currentTarget.dataset.action;try{if(k==="install")await restrictedInstall(this.actor);else if(k==="use")await restrictedUse(this.actor,e.currentTarget.dataset.id);else if(k==="reset")await restrictedReset(this.actor);else if(k==="event")await corruptionEvent(this.actor);else if(k==="bargain")await bargain(this.actor);else if(k==="threshold")await threshold(this.actor);}catch(err){ui.notifications.error(err.message);}});
    if(this.actor.isOwner)html.find(".gio-operation").on("click",async e=>{e.preventDefault();const k=e.currentTarget.dataset.action,key=e.currentTarget.dataset.key;try{if(k==="install")await installImplant(this.actor,key);else if(k==="remove")await removeImplant(this.actor,key);else if(k==="test")await contextualTest(this.actor);else if(k==="medical")await medicalHeal(this.actor);else if(k==="stabilise-test")await stabiliseTest(this.actor);else if(k==="catch-up")await catchUp(this.actor);}catch(err){ui.notifications.error(err.message);}});
    if(this.actor.isOwner) html.find(".gio-trait-action").on("click",async e=>{e.preventDefault();const k=e.currentTarget.dataset.action;try{if(k==="choose")await selectTrait(this.actor);else if(k==="reset-combat")await resetTraits(this.actor,"combat");else if(k==="reset-session")await resetTraits(this.actor,"session");else await manualUse(this.actor,k);}catch(err){ui.notifications.error(err.message);}});
    if (game.user.isGM && this.actor.isOwner) html.find(".gio-action").on("click", async event => {
      event.preventDefault();
      const a = this.actor;
      const action = event.currentTarget.dataset.action;
      const state = a.system.traumaState ?? "none";
      const hp = a.system.hitPoints;
      if (action === "corruption-up" || action === "corruption-down") {
        const n = Number(a.system.corruption ?? 0);
        return a.update({"system.corruption":Math.max(0,Math.min(6,n+(action === "corruption-up" ? 1 : -1)))});
      }
      if (action === "reset-rest") return a.update({"system.shortRestUsed":false});
      if (action === "stabilise" && state === "dying") return a.update({"system.traumaState":"stable","system.traumaRounds":0,"system.hitPoints.value":0});
      if (action === "tick" && ["dying","shock"].includes(state)) {
        const rounds = Math.max(0,Number(a.system.traumaRounds)-1);
        const update = {"system.traumaRounds":rounds};
        if (!rounds) {
          update["system.traumaState"] = state === "dying" ? "dead" : "none";
          if (state === "shock") update["system.hitPoints.value"] = 1;
        }
        return a.update(update);
      }
      if (action === "clinical" && !["dead","dying"].includes(state)) return a.update({"system.hitPoints.value":hp.max,"system.traumaState":"none","system.traumaRounds":0});
      if (action === "clear" && hp.value > 0 && ["stable","injured"].includes(state)) return a.update({"system.traumaState":"none","system.traumaRounds":0});
      ui.notifications.warn("This action is unavailable in the current Trauma state.");
    });
    html
      .find(".ability-link")
      .on("click", this._testAbility.bind(this));
    html.find(".item-eject").on("click", this._ejectApp.bind(this));
    html.find(".level-up-button").on("click", this._levelUp.bind(this));
    html.find(".reboot-button").on("click", this._reboot.bind(this));
    html.find(".use-app-button").on("click", this._useApp.bind(this));
    html.find(".use-nano-button").on("click", this._useNano.bind(this));
  }

  /** @override */
  async _onDropItem(event, itemData) {
    await this._tryToSlotApp(event, itemData);
  }

  async _tryToSlotApp(event, itemData) {
    const item = ((await super._onDropItem(event, itemData)) || []).pop();
    if (!item || item.type !== CY.itemTypes.app) {
      // we only slot apps...
      return;
    }
    const deck = this._findDropCyberdeck(event);
    if (deck && deck.type === CY.itemTypes.cyberdeck) {
      // ...onto cyberdecks
      await deck.slotApp(item);
    }
  }

  _findDropCyberdeck(event) {
    const dropIntoItem = $(event.srcElement).closest(".cyberdeck-row-wrapper");
    return dropIntoItem.length > 0
      ? this.actor.items.get(dropIntoItem.attr("data-item-id"))
      : null;
  }
  
  async _ejectApp(event) {
    event.preventDefault();
    const itemDiv = $(event.currentTarget).parents(".item");
    const itemId = itemDiv.data("itemId");
    const app = this.actor.items.get(itemId);
    await app.eject();
  }
    
  _testAbility(event) {
    event.preventDefault();
    // uiClick();
    const ability = event.currentTarget.dataset.ability;
    switch(ability) {
      case "agility":
        nopeShowAd(() => {
          uiSuccess();
          testAgility(this.actor);
        });        
        break;
      case "glitches":
        nopeShowAd(() => {
          uiSuccess();
          showGlitchesHelp(this.actor);
        });        
        break;
      case "knowledge":
        nopeShowAd(() => {
          uiSuccess();
          testKnowledge(this.actor);
        });        
        break;
      case "presence":
        nopeShowAd(() => {
          uiSuccess();
          testPresence(this.actor);
        });        
        break;
      case "strength":
        nopeShowAd(() => {
          uiSuccess();
          testStrength(this.actor);
        });        
        break;
      case "toughness":
        nopeShowAd(() => {
          uiSuccess();
          testToughness(this.actor);
        });        
        break;
    }
  }

  _levelUp(event) {
    event.preventDefault();
    // uiClick();
    nopeShowAd(() => {
      uiSuccess();
      // confirm before leveling
      const d = new Dialog({
        title: game.i18n.localize("CY.LevelUp"),
        content: `<p>${game.i18n.localize("CY.LevelUpHelp")}</p>`,
        buttons: {
          cancel: {
            label: game.i18n.localize("CY.Cancel"),
          },
          getbetter: {
            icon: '<i class="fas fa-check"></i>',
            label: game.i18n.localize("CY.LevelUp"),
            callback: () => rollLevelUp(this.actor),
          },
        },
        default: "cancel",
      });
      d.render(true);
    });
  }

  _reboot(event) {
    event.preventDefault();
    nopeShowAd(() => {
      uiSuccess();
      this.actor.reboot();
    });
  }

  _useApp(event) {
    event.preventDefault();
    // uiClick();
    const item = $(event.currentTarget).parents(".item");
    const itemId = item.data("itemId");
    nopeShowAd(() => {
      uiSuccess();
      rollUseApp(this.actor, itemId);
    });
  }

  _useNano(event) {
    event.preventDefault();
    // uiClick();
    const item = $(event.currentTarget).parents(".item");
    const itemId = item.data("itemId");
    nopeShowAd(() => {
      uiSuccess();
      rollUseNano(this.actor, itemId);
    });
  }
 }