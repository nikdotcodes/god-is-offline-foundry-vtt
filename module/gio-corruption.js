import { corruptionUpdate } from "./gio-rules.mjs";
// Generic restricted implant support. Campaign-specific definitions are entered privately by the GM.
import { ask } from "./gio-operations.js";
const scope=()=>game.system.id;
const esc=s=>String(s??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const clamp=n=>Math.max(0,Math.min(6,n));
const busy=new Set();
const flag="restrictedImplant";
export function restrictedRows(a){return a.items.filter(i=>i.getFlag(scope(),flag)).map(i=>({id:i.id,name:i.name,rule:i.getFlag(scope(),flag).rule,installed:i.system.equipped,used:i.getFlag(scope(),flag).used}));}
function gm(a){return game.user.isGM&&a.isOwner&&a.type==="character";}
async function record(a,delta,reason,extra={}){
 const before=a.system.corruption,after=corruptionUpdate(before,delta);
 const history=a.getFlag(scope(),"corruptionHistory")??[];
 await a.update({...extra,"system.corruption":after,["flags."+scope()+".corruptionHistory"]:[...history,{before,after,reason,at:Date.now()}].slice(-100)});
 if(before<6&&after===6)ui.notifications.warn("Threshold reached. Discuss transformation, resistance or severance with the player. No automatic loss of agency.");
}
export async function corruptionEvent(a){
 if(!gm(a))return;
 const input=await ask("Corruption event","<p>Warn the player before voluntary gains. Reduction requires a meaningful intervention, not rest or levelling.</p><label>Change <input name='delta' type='number' min='-3' max='3' value='1'></label><label>Player-visible reason <input name='reason' maxlength='160'></label>",h=>({delta:Number(h.find("[name=delta]").val()),reason:String(h.find("[name=reason]").val()??"").trim()}));
 if(!input||!Number.isInteger(input.delta)||Math.abs(input.delta)>3||!input.delta||!input.reason)return;
 await record(a,input.delta,input.reason);
}
export async function restrictedInstall(a){
 if(!gm(a)||busy.has(a.uuid))return;
 busy.add(a.uuid);
 try{
 const v=await ask("Restricted implant installation","<p>Enter only discovered, player-visible information. Confirm consent and installation cost in play.</p><label>Name <input name='name' maxlength='80'></label><label>Disclosed rule <textarea name='rule' rows='3'></textarea></label><label>Installation Corruption (1–2) <input name='cost' type='number' min='1' max='2' value='1'></label><label>Permanent maximum HP bonus <input name='hp' type='number' min='0' max='20' value='0'></label><label>Activation <select name='effect'><option value='manual'>GM adjudication</option><option value='heal'>Heal D6</option><option value='success'>Convert failed test to success (GM confirms)</option></select></label><label>Activation Corruption <input name='activation' type='number' min='0' max='3' value='0'></label>",h=>({name:String(h.find("[name=name]").val()??"").trim(),rule:String(h.find("[name=rule]").val()??"").trim(),cost:Number(h.find("[name=cost]").val()),hp:Number(h.find("[name=hp]").val()),effect:h.find("[name=effect]").val(),activation:Number(h.find("[name=activation]").val())}));
 if(!v)return;
 if(!v.name||!v.rule||v.name.length>80||v.rule.length>2000||![1,2].includes(v.cost)||!Number.isInteger(v.hp)||v.hp<0||v.hp>20||!Number.isInteger(v.activation)||v.activation<0||v.activation>3||!["manual","heal","success"].includes(v.effect))throw Error("Invalid implant definition.");
 if(a.system.corruption+v.cost>6||restrictedRows(a).some(i=>i.name.toLowerCase()===v.name.toLowerCase()))throw Error("Duplicate implant or insufficient Corruption capacity.");
 if(!await ask("Confirm installation","<p>Install "+esc(v.name)+" and gain "+v.cost+" Corruption?</p>"))return;
 const [item]=await a.createEmbeddedDocuments("Item",[{name:v.name,type:"equipment",img:"icons/svg/cog.svg",system:{description:"<p>"+esc(v.rule)+"</p>",cybertech:true,equipped:true,carrySlots:0,quantity:1},flags:{[scope()]:{[flag]:{rule:v.rule,hp:v.hp,effect:v.effect,activation:v.activation,used:false}}}}]);
 try{await record(a,v.cost,"Restricted implant installation",{"system.hitPoints.max":a.system.hitPoints.max+v.hp});}catch(e){await item.delete();throw e;}
 }finally{busy.delete(a.uuid);}
}
export async function restrictedUse(a,id){
 if(!gm(a)||busy.has(a.uuid))return;
 const i=a.items.get(id),v=i?.getFlag(scope(),flag);
 if(!v||!i.system.equipped||v.used)return;
 if(a.system.corruption+v.activation>6||a.system.corruption===6&&v.activation>0)throw Error("Resolve the Threshold first.");
 busy.add(a.uuid);
 try{
 if(!await ask("Activate "+esc(i.name),"<p>"+esc(v.rule)+"</p><p>Once per session. Activation Corruption: "+v.activation+". Confirm player agreement.</p>"))return;
 const extra={};
 if(v.effect==="heal"){if(a.system.hitPoints.value<=0||a.system.traumaState!=="none")throw Error("Resolve trauma before healing.");const roll=await new Roll("1d6").evaluate();extra["system.hitPoints.value"]=Math.min(a.system.hitPoints.max,a.system.hitPoints.value+roll.total);await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:"Implant healing"});}
 await record(a,v.activation,"Restricted implant activation",extra);
 await i.setFlag(scope(),flag,{...v,used:true});
 if(v.effect!=="heal")ui.notifications.info("GM: resolve the disclosed implant effect.");
 }finally{busy.delete(a.uuid);}
}
export async function restrictedReset(a){if(!gm(a))return;for(const i of a.items){const v=i.getFlag(scope(),flag);if(v)await i.setFlag(scope(),flag,{...v,used:false});}}
export async function bargain(a){
 if(!gm(a)||busy.has(a.uuid))return;
 if(a.system.corruption>=6)return ui.notifications.warn("Threshold: no further bargains until resolved.");
 busy.add(a.uuid);try{
 const kind=await ask("Unnatural bargain","<p>Confirm voluntary player consent. Costs are permanent until meaningfully reduced.</p><select name='kind'><option value='success'>Failed test becomes success (+1)</option><option value='heal'>Heal D8 (+1)</option><option value='secret'>Reveal guarded secret (+1)</option><option value='survive'>Survive trauma at full HP (+2)</option><option value='return'>Return recent deceased ally (+3; GM adjudicates consequences)</option></select>",h=>h.find("[name=kind]").val());
 if(!kind)return;
 const cost={success:1,heal:1,secret:1,survive:2,return:3}[kind];if(!cost||a.system.corruption+cost>6)throw Error("Insufficient Corruption capacity.");
 if(!await ask("Confirm bargain","<p>Gain "+cost+" Corruption? Confirm player agreement.</p>"))return;
 const extra={};
 if(kind==="heal"){if(a.system.hitPoints.value<=0||a.system.traumaState!=="none")throw Error("Use the survival bargain for unresolved trauma.");const roll=await new Roll("1d8").evaluate();extra["system.hitPoints.value"]=Math.min(a.system.hitPoints.max,a.system.hitPoints.value+roll.total);await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:"Bargain healing"});}
 if(kind==="survive"){if(a.system.traumaState==="dead")throw Error("A deceased character requires separate GM adjudication.");extra["system.hitPoints.value"]=a.system.hitPoints.max;extra["system.traumaState"]="none";extra["system.traumaRounds"]=0;}
 await record(a,cost,"Voluntary bargain: "+kind,extra);
 if(["success","secret","return"].includes(kind))ui.notifications.info("GM: resolve the agreed narrative effect.");
 }finally{busy.delete(a.uuid);}
}
export async function threshold(a){
 if(!gm(a)||a.system.corruption!==6)return;
 const decision=await ask("Threshold","<p>The player chooses. No automatic death, transformation or loss of control.</p><select name='choice'><option>Resist</option><option>Seek severance</option><option>Accept transformation</option></select>",h=>h.find("[name=choice]").val());
 if(decision)await a.setFlag(scope(),"thresholdDecision",decision);
}
