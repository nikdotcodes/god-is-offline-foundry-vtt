import { recoveryUpdate } from "./gio-rules.mjs";
import { contextualDR,hasTrait,offer,resetTraits } from "./gio-traits.js";
import { rollLevelUp } from "./actor/level-up.js";
const scope=()=>game.system.id;
const busy=new Set();
const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
export const implants={
 "predator-optics":{name:"Predator Optics",price:1200,rule:"Dark sight; sight-based perception DR−2."},
 "reflex-accelerator":{name:"Reflex Accelerator",price:2500,period:"combat",rule:"Reroll failed defence once per combat."},
 "subdermal-plating":{name:"Subdermal Plating",price:2000,rule:"D2 damage reduction while unarmoured."},
 "emergency-cardiopump":{name:"Emergency Cardiopump",price:3000,period:"mission",rule:"Reroll Critical Trauma once per mission."},
 "industrial-muscle-grafts":{name:"Industrial Muscle Grafts",price:1800,rule:"Lifting, breaking and forcing DR−2."},
 "neural-coprocessor":{name:"Neural Coprocessor",price:2200,period:"session",rule:"Reroll Knowledge once per session."}
};
const active=(a,k)=>a.items.find(i=>i.getFlag(scope(),"catalogKey")==="implant-"+k&&i.system.equipped);
export const hasImplant=(a,k)=>!!active(a,k);
export function implantRows(a){return Object.entries(implants).map(([key,v])=>{const item=active(a,key);return {...v,key,installed:!!item,used:!!item?.getFlag(scope(),"implantUsed")};});}
export function ask(title,content,read=()=>true){return new Promise(resolve=>new Dialog({title,content,buttons:{yes:{label:"Confirm",callback:h=>resolve(read(h))},no:{label:"Cancel",callback:()=>resolve(null)}},default:"no",close:()=>resolve(null)},{width:510,resizable:true}).render(true));}
export async function installImplant(a,key){
 if(!game.user.isGM||!a.isOwner||a.type!=="character"||busy.has(a.uuid)||!implants[key]||active(a,key))return;
 busy.add(a.uuid);
 try{
 const v=implants[key];
 const fee=await ask("Install "+v.name,"<p>Confirm purchase and installation. Base price "+v.price+"¤.</p><label>Total charge <input name='cost' type='number' min='0' value='"+(v.price+300)+"'></label>",h=>Number(h.find("[name=cost]").val()));
 if(fee===null||!Number.isSafeInteger(fee)||fee<0||fee>a.system.credits||active(a,key))return ui.notifications.warn("Installation cancelled or insufficient credits.");
 let item=a.items.find(i=>i.getFlag(scope(),"catalogKey")==="implant-"+key);
 const existing=!!item;
 if(item)await item.update({"system.equipped":true});
 else [item]=await a.createEmbeddedDocuments("Item",[{name:v.name,type:"equipment",img:"icons/svg/cog.svg",system:{description:"<p>"+esc(v.rule)+"</p>",price:v.price,quantity:1,carrySlots:0,cybertech:true,equipped:true},flags:{[scope()]:{catalogKey:"implant-"+key}}}]);
 try{await a.update({"system.credits":a.system.credits-fee});}catch(e){if(existing)await item.update({"system.equipped":false});else await item.delete();throw e;}
 }finally{busy.delete(a.uuid);}
}
export async function removeImplant(a,key){if(!game.user.isGM||!a.isOwner)return;const i=active(a,key);if(i&&await ask("Remove implant","<p>Uninstall without refund or automatic healing?</p>"))await i.update({"system.equipped":false});}
const implantLocks=new Set();
export async function offerImplant(a,key,description){
 const lock=a.uuid+":"+key;if(implantLocks.has(lock))return false;implantLocks.add(lock);
 try{
 const i=active(a,key);if(!a.isOwner||!i||i.getFlag(scope(),"implantUsed")||!implants[key]?.period)return false;
 if(!await ask(implants[key].name,"<p>"+esc(description)+"</p>"))return false;
 if(i.getFlag(scope(),"implantUsed")||!active(a,key))return false;
 await i.setFlag(scope(),"implantUsed",true);return true;
 }finally{implantLocks.delete(lock);}
}
export async function resetImplants(a,period){if(!game.user.isGM||!a.isOwner)return;for(const [key,v] of Object.entries(implants))if(v.period===period){const i=active(a,key);if(i)await i.setFlag(scope(),"implantUsed",false);}}
export async function contextualTest(a){
 if(!a.isOwner||a.type!=="character")return;
 const contexts={hacking:["knowledge","Resist hostile hacking"],repair:["knowledge","Repair technology"],social:["presence","Bargain / persuade"],stealth:["agility","Stealth"],sight:["presence","Sight-based perception"],force:["strength","Lift / break / force"],knowledge:["knowledge","General Knowledge"]};
 const input=await ask("Contextual test","<select name='kind'>"+Object.entries(contexts).map(([k,v])=>"<option value='"+k+"'>"+v[1]+"</option>").join("")+"</select><label>Base DR (include situational modifiers)<input name='dr' type='number' value='12'></label>",h=>({kind:h.find("[name=kind]").val(),dr:Number(h.find("[name=dr]").val())}));
 if(!input||!contexts[input.kind]||!Number.isFinite(input.dr))return;
 const [ability,label]=contexts[input.kind];let dr=contextualDR(a,input.kind,input.dr);
 if(input.kind==="sight"&&hasImplant(a,"predator-optics")||input.kind==="force"&&hasImplant(a,"industrial-muscle-grafts"))dr-=2;
 const formula="1d20 + "+a.system.abilities[ability].value;
 let roll=await new Roll(formula).evaluate();
 const reroll=roll.total<dr&&((input.kind==="stealth"&&await offer(a,"ghost-protocol","Reroll failed stealth?"))||(ability==="knowledge"&&await offerImplant(a,"neural-coprocessor","Reroll this Knowledge test?")));
 if(reroll){await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:label+" — discarded"});roll=await new Roll(formula).evaluate();}
 await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:label+" / DR "+dr+" — "+(roll.total>=dr?"Success":"Failure")});
}
export async function medicalHeal(a){
 if(!game.user.isGM||!a.isOwner)return;
 const characters=game.actors.filter(x=>x.type==="character");
 const input=await ask("Administer medical supplies","<p>GM confirms supplies consumed and treatment permitted.</p><select name='target'>"+characters.map(x=>"<option value='"+x.id+"'>"+esc(x.name)+"</option>").join("")+"</select><label>Base healing <input name='hp' type='number' min='0' value='4'></label>",h=>({target:h.find("[name=target]").val(),hp:Number(h.find("[name=hp]").val())}));
 if(!input||!Number.isSafeInteger(input.hp)||input.hp<0)return;
 const t=game.actors.get(input.target);if(!t||t.type!=="character")return;
 const amount=input.hp+(hasTrait(a,"street-surgeon")?2:0);
 const update=recoveryUpdate(t.system,amount);if(!update)return ui.notifications.warn("Resolve trauma first.");await t.update(update);
}
export async function catchUp(a){
 if(!game.user.isGM||!a.isOwner)return;
 const target=await ask("Replacement character","<p>Choose target party level. Each milestone is confirmed individually.</p><input name='level' type='number' min='1' max='6' value='"+a.system.level+"'>",h=>Number(h.find("[name=level]").val()));
 if(!Number.isInteger(target)||target<1||target>6)return;
 while(a.system.level<target){const old=a.system.level;await rollLevelUp(a);if(a.system.level===old)break;}
}
export function registerGIOOperations(){
 Hooks.on("deleteCombat",async(combat,options,userId)=>{if(!game.user.isGM||game.user.id!==userId||!combat.getFlag(scope(),"encounterReset"))return;const seen=new Set();for(const c of combat.combatants){const a=c.actor;if(a?.type!=="character"||seen.has(a.uuid))continue;seen.add(a.uuid);await a.update({"system.shortRestUsed":false});}});
 Hooks.on("updateCombat",async(combat,change,options,userId)=>{
 if(!game.user.isGM||game.user.id!==userId||change.round!==1||combat.getFlag(scope(),"encounterReset"))return;
 try{await combat.setFlag(scope(),"encounterReset",true);const seen=new Set();for(const c of combat.combatants){const a=c.actor;if(a?.type!=="character"||seen.has(a.uuid))continue;seen.add(a.uuid);await resetTraits(a,"combat");await resetImplants(a,"combat");}}catch(e){console.error("GIO encounter reset",e);}
 });
}
