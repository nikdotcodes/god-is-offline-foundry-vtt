import { sendBroadcast } from "./gio-immersion.js";
import { importScenes,repairSceneBackgrounds } from "./gio-scenes.js";
import { trackingDefaults,trackingAction } from "./gio-campaign-tracking.js";
import { restrictedReset } from "./gio-corruption.js";
import { resetImplants } from "./gio-operations.js";
import { resetTraits } from "./gio-traits.js";
import { updateJournalFormatting, importJournalImages, previewJournalImages } from "./gio-journal-layout.js";
import { installPlayerJournals, importPrivateGMJournals } from "./gio-journals.js";
import { installPlayerCatalogues } from "./gio-catalogues.js";
import { rollLevelUp } from "./actor/level-up.js";

// Private state lives in a GM-only JournalEntry, not a world setting broadcast to players.
const scope=()=>game.system.id;
const esc=s=>String(s??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
const defaults=()=>({session:1,notes:"",clocks:[{name:"Faction 1",value:0,max:4},{name:"Faction 2",value:0,max:4},{name:"Faction 3",value:0,max:4},{name:"Faction 4",value:0,max:4},{name:"Manifestation",value:1,max:6}],crew:[]});
let opening=false;
async function stateDocument(){
 if(!game.user.isGM) throw Error("GM only.");
 let doc=game.journal.find(j=>j.getFlag(scope(),"managerState"));
 if(!doc) doc=await JournalEntry.create({name:"GIO — Private Campaign State",ownership:{default:0},flags:{[scope()]:{managerState:defaults()}}});
 if((doc.ownership.default ?? 0) > 0 || Object.entries(doc.ownership).some(([id,level]) => id !== "default" && level > 0 && !game.users.get(id)?.isGM)) throw Error("Campaign state has non-private ownership. Set all player permissions to None before opening.");
 return doc;
}
const read=doc=>({...trackingDefaults(),...{reputation:0,contracts:"",timeline:"",relationships:"",downtime:"",objectives:""},...foundry.utils.deepClone(doc.getFlag(scope(),"managerState"))});
async function save(doc,state){await doc.setFlag(scope(),"managerState",state);}
async function reveal(entry){
 if(!entry || !entry.getFlag(scope(),"campaignJournalKey")?.startsWith("gm:handout-") || entry.getFlag(scope(),"managerState")) throw Error("Cannot reveal campaign state.");
 if(entry.getFlag(scope(),"campaignJournalKey")?.startsWith("gm:") && !entry.getFlag(scope(),"campaignJournalKey")?.startsWith("gm:handout-")) throw Error("GM reference journals cannot be revealed through this control.");
 const ok=await new Promise(resolve=>new Dialog({title:"Reveal handout",content:"<p>Make "+esc(entry.name)+" and all its pages visible to every player?</p>",buttons:{yes:{label:"Reveal",callback:()=>resolve(true)},no:{label:"Cancel",callback:()=>resolve(false)}},default:"no",close:()=>resolve(false)}).render(true));
 if(!ok)return;
 await entry.update({"ownership.default":CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER});
 if(entry.pages.size) await entry.updateEmbeddedDocuments("JournalEntryPage",entry.pages.map(p=>({_id:p.id,"ownership.default":CONST.DOCUMENT_OWNERSHIP_LEVELS.INHERIT})));
 ui.notifications.info("Handout revealed: "+entry.name);
}
class GIOCampaignManager extends foundry.appv1.api.Application {
 static get defaultOptions(){return foundry.utils.mergeObject(super.defaultOptions,{id:"gio-campaign-manager",title:"GOD_IS_OFFLINE // Campaign Manager",classes:["cy","sheet","gio-manager"],template:"systems/cy-borg/templates/gio-manager.html",width:880,height:760,resizable:true});}
 constructor(doc){super();this.doc=doc;this.busy=false;}
 async getData(){
  if(!game.user.isGM)throw Error("GM only.");
  const s=read(this.doc);
  const actors=game.actors.filter(a=>a.type==="character").map(a=>({id:a.id,name:a.name,level:a.system.level??1,hp:a.system.hitPoints.value,selected:s.crew.includes(a.id)}));
  const handouts=game.journal.filter(j=>j.getFlag(scope(),"campaignJournalKey")?.startsWith("gm:handout-")).map(j=>({id:j.id,name:j.name}));
  const illustrated=game.journal.filter(j=>j.pages.some(p=>p.getFlag(scope(),"journalImage"))).map(j=>({id:j.id,name:j.name}));
  return {state:s,actors,handouts,illustrated,servers:s.servers.map((x,i)=>({...x,index:i})),encounterSegments:Array.from({length:s.encounterMax},(_,i)=>i<s.encounterValue?"■":"□").join(" "),clocks:s.clocks.map((c,i)=>({...c,index:i,segments:Array.from({length:c.max},(_,n)=>n<c.value?"■":"□").join(" ")}))};
 }
 activateListeners(html){
  super.activateListeners(html);
  html.find(".gio-manager-action").on("click",async event=>{
   event.preventDefault();if(this.busy||!game.user.isGM)return;
   this.busy=true;html.find(".gio-manager-action").prop("disabled",true);
   try{
    const action=event.currentTarget.dataset.action;
    await stateDocument();
    const s=read(this.doc);
    if(action==="broadcast")await sendBroadcast();
    else if(action==="install")await installPlayerJournals();
    else if(action==="catalogues")await installPlayerCatalogues();
    else if(action==="import")await importPrivateGMJournals();
    else if(action==="import-scenes")await importScenes();
    else if(action==="repair-scenes")await repairSceneBackgrounds();
    else if(action==="format")await updateJournalFormatting();
    else if(action==="images")await importJournalImages();
    else if(action==="preview-images")await previewJournalImages(game.journal.get(html.find('[name="illustrated"]').val()));
    else if(action==="save"){
     s.session=Math.max(1,Math.trunc(Number(html.find('[name="session"]').val())||1));
     s.notes=String(html.find('[name="notes"]').val()??"");
     s.crew=html.find('[name="crew"]:checked').map((i,e)=>e.value).get();
     s.clocks.forEach((c,i)=>{c.name=String(html.find('[name="clock-'+i+'"]').val()??c.name).trim()||c.name;});
     s.reputation=Math.max(-2,Math.min(2,Math.trunc(Number(html.find('[name="reputation"]').val())||0)));
     for(const field of ["contracts","timeline","relationships","downtime","objectives"])s[field]=String(html.find('[name="'+field+'"]').val()??s[field]);
     await save(this.doc,s);ui.notifications.info("Campaign state saved.");
    }else if(action==="clock"){
     const i=Number(event.currentTarget.dataset.index),delta=Number(event.currentTarget.dataset.delta);
     if(!s.clocks[i]||![-1,1].includes(delta))return;
     s.clocks[i].value=Math.max(0,Math.min(s.clocks[i].max,s.clocks[i].value+delta));await save(this.doc,s);
    }else if(action==="reset-traits-session"||action==="reset-traits-combat"||action==="reset-implants-mission"){
     for(const id of s.crew){const a=game.actors.get(id);if(a?.type==="character"){const period=action.split("-").at(-1);await resetTraits(a,period);await resetImplants(a,period);if(period==='session')await restrictedReset(a);}}
     ui.notifications.info("Saved crew trait uses reset.");
    }else if(action==="advance"){
     const crew=s.crew.map(id=>game.actors.get(id)).filter(a=>a?.type==="character");
     if(!crew.length)throw Error("Save a crew selection first.");
     // Separate confirmations retain each character's ability choice. No silent catch-up.
     for(const actor of crew){
      const before=actor.system.level??1;
      if(before>=6||actor.system.hitPoints.value<=0||!["none",undefined].includes(actor.system.traumaState)) {ui.notifications.warn("Skipped "+actor.name+": not eligible.");continue;}
      await rollLevelUp(actor);
      if((actor.system.level??1)===before){ui.notifications.warn("Advancement stopped at "+actor.name+". Earlier changes were retained.");break;}
     }
    }else if(/^(server-|job-|task-|session-|encounter-)/.test(action)){
     if(await trackingAction(action,s,event.currentTarget))await save(this.doc,s);
    }else if(action==="reveal")await reveal(game.journal.get(html.find('[name="handout"]').val()));
    else if(action==="open"){
     const doc=game.journal.get(html.find('[name="handout"]').val());if(doc)doc.sheet.render(true);
    }
   }catch(error){console.error("GIO manager",error);ui.notifications.error(error.message);}
   finally{this.busy=false;this.render(false);}
  });
 }
}
let manager;
export async function openCampaignManager(){
 if(!game.user.isGM||opening)return;
 opening=true;
 try{if(!manager)manager=new GIOCampaignManager(await stateDocument());manager.render(true);}
 catch(error){ui.notifications.error(error.message);console.error(error);}
 finally{opening=false;}
}
export function registerCampaignManager(){
 Hooks.on("renderActorDirectory",(app,html)=>{
  if(!game.user.isGM)return;
  const root=html instanceof HTMLElement?html:html[0];
  const header=root?.querySelector(".directory-header");
  if(!header||root.querySelector(".gio-manager-launch"))return;
  const wrapper=document.createElement("header");wrapper.className="directory-header gio-manager-launch";
  wrapper.innerHTML='<div class="header-actions action-buttons flexrow"><button type="button"><i class="fas fa-terminal"></i> Campaign Manager</button></div>';
  wrapper.querySelector("button").addEventListener("click",openCampaignManager);
  header.before(wrapper);
 });
}
