import { rollBattered } from "./combat/battered.js";
import { ask } from "./gio-operations.js";
const scope=()=>game.system.id;
const locks=new Set();
export function registerTraumaControls(){
 game.settings.register(scope(),"autoTrauma",{name:"Automatic Critical Trauma",hint:"GM rolls trauma on a character crossing zero HP. Requires an active GM.",scope:"world",config:true,type:Boolean,default:false});
 game.settings.register(scope(),"autoTraumaRounds",{name:"Automatic Trauma countdown",hint:"Advance dying and shock countdowns on combat round changes.",scope:"world",config:true,type:Boolean,default:false});
 Hooks.on("updateActor",async(a,change)=>{
  if(!game.user.isGM||game.users.activeGM?.id!==game.user.id||!game.settings.get(scope(),"autoTrauma")||a.type!=="character"||locks.has(a.uuid))return;
  if(!foundry.utils.hasProperty(change,"system.hitPoints.value"))return;
  if(a.system.hitPoints.value>0||a.system.traumaState==="dead"||a.system.traumaState!=="none"&&a.system.hitPoints.value> -a.system.hitPoints.max)return;
  locks.add(a.uuid);try{await rollBattered(a);}catch(e){console.error("GIO trauma",e);}finally{locks.delete(a.uuid);}
 });
 Hooks.on("updateCombat",async(c,change,opts,userId)=>{
  if(!game.user.isGM||game.user.id!==userId||!game.settings.get(scope(),"autoTraumaRounds")||!Number.isInteger(change.round)||change.round<2)return;
  const previous=c.getFlag(scope(),"traumaTickRound")??0;if(change.round<=previous)return;
  await c.setFlag(scope(),"traumaTickRound",change.round);
  const seen=new Set();
  for(const cb of c.combatants){const a=cb.actor;if(a?.type!=="character"||seen.has(a.uuid)||!["dying","shock"].includes(a.system.traumaState))continue;seen.add(a.uuid);
   const rounds=Math.max(0,a.system.traumaRounds-1),update={"system.traumaRounds":rounds};
   if(!rounds){update["system.traumaState"]=a.system.traumaState==="dying"?"dead":"none";if(a.system.traumaState==="shock")update["system.hitPoints.value"]=1;}
   await a.update(update);
  }
 });
}
export async function stabiliseTest(a){
 if(!game.user.isGM||a.system.traumaState!=="dying")return;
 const choices=game.actors.filter(x=>x.type==="character"&&x.system.hitPoints.value>0&&x.system.traumaState==="none");
 const id=await ask("Stabilisation","<p>GM confirms supplies and access. Roll Knowledge DR12.</p><select name='medic'>"+choices.map(x=>"<option value='"+x.id+"'>"+foundry.utils.escapeHTML(x.name)+"</option>").join("")+"</select>",h=>h.find("[name=medic]").val());
 const medic=game.actors.get(id);if(!medic||!choices.includes(medic))return;
 const roll=await new Roll("1d20 + "+medic.system.abilities.knowledge.value).evaluate();
 if(roll.total>=12&&a.system.traumaState==="dying")await a.update({"system.traumaState":"stable","system.traumaRounds":0,"system.hitPoints.value":0});
 await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:medic}),flavor:"Stabilisation DR12 — "+(roll.total>=12?"Success":"Failure")});
}
