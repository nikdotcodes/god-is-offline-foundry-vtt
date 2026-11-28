// Native feat/equipment documents; rules remain manual until effect automation.
const traits=[
["Hard to Kill","+4 permanent maximum HP."],["Combat Reflexes","Once per combat reduce defence DR by 4."],["Weapons Specialist","Choose a weapon category; attacks with it have DR−2."],["Overclocked","Once per session take an additional action on your combat turn."],
["Black ICE","Resist hostile hacking at DR−2."],["Pain Editor","Once per session reduce incoming damage by D6."],["Ghost Protocol","Once per session reroll a failed stealth test."],["Machine Whisperer","Repair or modify technology at DR−2."],
["Occult Resonance","Activate Nano Powers at DR−2."],["Dead Channel","Once per session ask a nearby digital Echo one question within its knowledge."],["Glitch Magnet","+1 Glitch at normal refresh."],["Premonition","Once per session ask the GM about an immediate hidden danger, if any."],
["Street Surgeon","Medical supplies you administer heal +2 HP."],["Scavenger","Once per session reroll a loot-table result."],["Death Defiant","Once per session reroll Critical Trauma; accept the second result."],["Silver Tongue","Bargaining and persuasion DR−2."]];
const implants=[
["Predator Optics",1200,"See in darkness; sight-based perception DR−2."],["Reflex Accelerator",2500,"Once per combat reroll a failed defence."],["Subdermal Plating",2000,"Unarmoured damage reduction D2; does not stack with worn armour."],["Emergency Cardiopump",3000,"Once per mission reroll Critical Trauma; accept the second result."],["Industrial Muscle Grafts",1800,"Lifting, breaking and forcing DR−2."],["Neural Coprocessor",2200,"Once per session reroll Knowledge."]];
const scope=()=>game.system.id;
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
async function packFor(name,label,type,privatePack){
 const id="world."+name;
 let pack=game.packs.get(id);
 if(!pack)pack=await CompendiumCollection.createCompendium({name,label,type,package:"world",system:scope(),ownership:{PLAYER:privatePack?"NONE":"OBSERVER",TRUSTED:privatePack?"NONE":"OBSERVER",ASSISTANT:privatePack?"NONE":"OWNER"}});
 if(pack.documentName!==type)throw Error("Wrong document type for "+id);
 if(privatePack)await pack.configure({ownership:{PLAYER:"NONE",TRUSTED:"NONE",ASSISTANT:"NONE"}});
 return pack;
}
async function populate(pack,docs,cls){
 const locked=pack.locked;
 try{
  if(locked)await pack.configure({locked:false});
  const existing=new Set((await pack.getDocuments()).map(d=>d.getFlag(scope(),"catalogKey")));
  let count=0;
  for(const d of docs){
   if(existing.has(d.flags[scope()].catalogKey))continue;
   await cls.create(d,{pack:pack.collection});count++;
  }
  return count;
 }finally{if(locked)await pack.configure({locked:true});}
}
export async function installPlayerCatalogues(){
 if(!game.user.isGM)throw Error("GM only.");
 const a=await packFor("gio-traits","GIO — Character Traits","Item",false);
 const b=await packFor("gio-cyberware","GIO — Conventional Cyberware","Item",false);
 const t=traits.map(([name,rule])=>({name,type:"feat",img:"icons/svg/upgrade.svg",system:{description:"<p>"+esc(rule)+"</p><p>Milestone trait; apply effects manually. Permanent trait DR reductions do not stack.</p>"},flags:{[scope()]:{catalogKey:"trait-"+slug(name)}}}));
 const c=implants.map(([name,price,rule])=>({name,type:"equipment",img:"icons/svg/cog.svg",system:{description:"<p>"+esc(rule)+"</p><p>Installation extra; effects manual.</p>",price,quantity:1,carrySlots:0,cybertech:true,equipped:false},flags:{[scope()]:{catalogKey:"implant-"+slug(name)}}}));
 const count=await populate(a,t,Item)+await populate(b,c,Item);
 ui.notifications.info("GIO catalogue: "+count+" new items.");
}
export function validateEnemies(enemies){
 if(!Array.isArray(enemies))throw Error("Invalid enemies array.");
 const keys=new Set();
 for(const e of enemies){
  if(!e||typeof e.key!=="string"||!e.key||keys.has(e.key)||typeof e.name!=="string"||!Number.isInteger(e.hp)||e.hp<1||!Number.isInteger(e.morale)||e.morale<0||typeof e.armor!=="string"||typeof e.attack!=="string"||typeof e.special!=="string")throw Error("Invalid enemy entry.");
  keys.add(e.key);
 }
}
export async function installPrivateEnemies(enemies){
 if(!game.user.isGM)throw Error("GM only.");
 validateEnemies(enemies);
 if(!enemies.length)return;
 const pack=await packFor("gio-enemies","GIO — GM Enemy Actors","Actor",true);
 const docs=enemies.map(e=>({name:e.name,type:"npc",img:"icons/svg/mystery-man.svg",ownership:{default:0},prototypeToken:{actorLink:false,disposition:-1},system:{hitPoints:{max:e.hp,value:e.hp},morale:e.morale,armor:esc(e.armor),attack:esc(e.attack),special:"<p>"+esc(e.special)+"</p>",description:""},flags:{[scope()]:{catalogKey:"enemy-"+e.key}}}));
 const count=await populate(pack,docs,Actor);
 ui.notifications.info("GIO enemies: "+count+" new actors. Check compendium permissions before play.");
}
