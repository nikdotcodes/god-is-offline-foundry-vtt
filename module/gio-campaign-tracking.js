import { ask,resetImplants } from "./gio-operations.js";
import { resetTraits } from "./gio-traits.js";
import { restrictedReset } from "./gio-corruption.js";
const scope=()=>game.system.id;
const esc=s=>String(s??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
export const serverStatuses=["Unknown","Online","Isolated","Destroyed","Reprogrammed","Liberated","Transferred"];
export const contractStatuses=["Draft","Available","Accepted","Completed","Failed"];
export const objectiveStatuses=["Open","In progress","Resolved","Abandoned"];
export function trackingDefaults(){return {servers:Array.from({length:7},(_,i)=>({name:"Server "+(i+1),status:"Unknown",notes:""})),jobs:[],tasks:[],sessionLog:[],sessionActive:false,encounterName:"",encounterValue:0,encounterMax:4};}
export function boundedClock(value,max){return Math.max(0,Math.min(max,Math.trunc(Number(value)||0)));}
const options=(values,selected)=>values.map(v=>'<option value="'+esc(v)+'" '+(v===selected?"selected":"")+'>'+esc(v)+'</option>').join("");
const readText=(h,name)=>String(h.find('[name="'+name+'"]').val()??"").trim();
const input=(name,label,value="")=>'<label>'+label+'<input name="'+name+'" value="'+esc(value)+'" maxlength="120"></label>';
const area=(name,label,value="")=>'<label>'+label+'<textarea name="'+name+'" rows="4">'+esc(value)+'</textarea></label>';
const uid=()=>foundry.utils.randomID();
async function editServer(s,index){
 const row=s.servers[index];if(!row)return false;
 const v=await ask("Server record // private",input("name","Name",row.name)+'<label>Status<select name="status">'+options(serverStatuses,row.status)+'</select></label>'+area("notes","Private notes",row.notes),h=>({name:readText(h,"name"),status:readText(h,"status"),notes:readText(h,"notes")}));
 if(!v||!v.name||!serverStatuses.includes(v.status))return false;s.servers[index]=v;return true;
}
async function editRecord(s,type,id){
 const isJob=type==="job",list=isJob?s.jobs:s.tasks,statuses=isJob?contractStatuses:objectiveStatuses;
 const row=list.find(x=>x.id===id)??{id:uid(),name:"",status:statuses[0],description:"",reward:"",notes:""};
 const v=await ask(isJob?"Contract // private draft":"Objective // private",input("name","Title",row.name)+'<label>Status<select name="status">'+options(statuses,row.status)+'</select></label>'+area("description",isJob?"Player-facing briefing (no spoilers)":"Objective",row.description)+(isJob?input("reward","Reward",row.reward):"")+area("notes","Private GM notes",row.notes),h=>({id:row.id,name:readText(h,"name"),status:readText(h,"status"),description:readText(h,"description"),reward:readText(h,"reward"),notes:readText(h,"notes")}));
 if(!v||!v.name||!statuses.includes(v.status))return false;
 const i=list.findIndex(x=>x.id===v.id);if(i<0)list.push(v);else list[i]=v;return true;
}
export function publicContract(job){return {name:job.name,status:job.status,description:job.description,reward:job.reward};}
async function publish(s,id){
 const job=s.jobs.find(x=>x.id===id);if(!job)return false;
 if(job.status==="Draft")throw Error("Change draft status before publication.");
 const p=publicContract(job);
 const body="<h2>"+esc(p.name)+"</h2><p><strong>Status:</strong> "+esc(p.status)+"</p><p><strong>Reward:</strong> "+esc(p.reward)+"</p><p>"+esc(p.description).replaceAll("\n","</p><p>")+"</p>";
 if(!await ask("Publish contract to all players","<p>Only the following content will be shared. Private notes are excluded.</p>"+body))return false;
 const key="public-contract:"+job.id;
 let j=game.journal.find(x=>x.getFlag(scope(),"campaignJournalKey")===key);
 if(j){
  const page=j.pages.find(x=>x.getFlag(scope(),"contractPage")===job.id);
  if(!page)throw Error("Published page missing; repair the journal manually.");
  await page.update({"text.content":body});
  await j.update({name:"GIO — "+job.name,"ownership.default":CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER});
 }else await JournalEntry.create({name:"GIO — "+job.name,ownership:{default:CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER},flags:{[scope()]:{campaignJournalKey:key}},pages:[{name:"Contract",type:"text",ownership:{default:CONST.DOCUMENT_OWNERSHIP_LEVELS.INHERIT},flags:{[scope()]:{contractPage:job.id}},text:{format:CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML,content:body}}]});
 ui.notifications.info("Contract published. Re-publish after editing to update player copy.");return false;
}
async function startSession(s){
 if(s.sessionActive)throw Error("A session is already active.");
 if(!s.crew.length)throw Error("Save crew selection first.");
 if(!await ask("Start session "+s.session,"<p>Reset session and combat uses for the saved crew? Mission uses remain unchanged.</p>"))return false;
 for(const id of s.crew){const a=game.actors.get(id);if(a?.type!=="character")continue;for(const period of ["session","combat"]){await resetTraits(a,period);await resetImplants(a,period);}await restrictedReset(a);}
 s.sessionActive=true;s.sessionLog.push({session:s.session,event:"Started",summary:"",at:Date.now()});return true;
}
async function endSession(s){
 if(!s.sessionActive)throw Error("No active session.");
 const summary=await ask("Close session "+s.session,area("summary","Private debrief",s.notes),h=>readText(h,"summary"));
 if(summary===null)return false;
 s.sessionLog.push({session:s.session,event:"Ended",summary,at:Date.now()});s.sessionActive=false;s.session++;return true;
}
async function editEncounter(s){
 const v=await ask("Encounter response clock",input("name","Name",s.encounterName)+'<label>Segments<input name="max" type="number" min="2" max="12" value="'+s.encounterMax+'"></label>',h=>({name:readText(h,"name"),max:Number(h.find("[name=max]").val())}));
 if(!v||!v.name||!Number.isInteger(v.max)||v.max<2||v.max>12)return false;
 s.encounterName=v.name;s.encounterMax=v.max;s.encounterValue=boundedClock(s.encounterValue,v.max);return true;
}
export async function trackingAction(action,s,el){
 if(!game.user.isGM)throw Error("GM only.");
 const id=el.dataset.id;
 switch(action){
 case "server-edit":return editServer(s,Number(el.dataset.index));
 case "job-edit":return editRecord(s,"job",id);
 case "task-edit":return editRecord(s,"task",id);
 case "job-publish":return publish(s,id);
 case "session-start":return startSession(s);
 case "session-end":return endSession(s);
 case "encounter-edit":return editEncounter(s);
 case "encounter-tick":s.encounterValue=boundedClock(s.encounterValue+Number(el.dataset.delta),s.encounterMax);return true;
 case "encounter-reset":if(!await ask("Reset encounter clock","<p>Return this clock to zero?</p>"))return false;s.encounterValue=0;return true;
 default:return false;
 }
}
