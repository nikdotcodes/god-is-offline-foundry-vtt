export const traits=[
["Hard to Kill","+4 permanent maximum HP."],["Combat Reflexes","Once per combat reduce defence DR by 4."],["Weapons Specialist","Choose a weapon category; attacks with it have DR−2."],["Overclocked","Once per session take an additional action on your combat turn."],
["Black ICE","Resist hostile hacking at DR−2."],["Pain Editor","Once per session reduce incoming damage by D6."],["Ghost Protocol","Once per session reroll a failed stealth test."],["Machine Whisperer","Repair or modify technology at DR−2."],
["Occult Resonance","Activate Nano Powers at DR−2."],["Dead Channel","Once per session ask a nearby digital Echo one question within its knowledge."],["Glitch Magnet","+1 Glitch at normal refresh."],["Premonition","Once per session ask the GM about an immediate hidden danger, if any."],
["Street Surgeon","Medical supplies you administer heal +2 HP."],["Scavenger","Once per session reroll a loot-table result."],["Death Defiant","Once per session reroll Critical Trauma; accept the second result."],["Silver Tongue","Bargaining and persuasion DR−2."]];
export const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const scope=()=>game.system.id;
export const limits={"combat-reflexes":"combat",overclocked:"session","pain-editor":"session","ghost-protocol":"session","dead-channel":"session",premonition:"session",scavenger:"session","death-defiant":"session"};
export const slots=level=>Number(level)>=5?2:Number(level)>=3?1:0;
export const ownedTraits=a=>a.items.filter(i=>i.type==="feat"&&traits.some(([n])=>i.getFlag(scope(),"catalogKey")==="trait-"+slug(n)));
export const hasTrait=(a,k)=>ownedTraits(a).some(i=>i.getFlag(scope(),"catalogKey")==="trait-"+k);
const uses=a=>a.getFlag(scope(),"traitUses")??{};
export const available=(a,k)=>hasTrait(a,k)&&!!limits[k]&&!uses(a)[k];
const busy=new Set();
const useLocks=new Set();
const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
function choose(title,content,read,width=420){return new Promise(resolve=>new Dialog({title,content,buttons:{yes:{label:"Confirm",callback:h=>resolve(read(h))},no:{label:"Cancel",callback:()=>resolve(null)}},default:"no",close:()=>resolve(null)},{width,resizable:true}).render(true));}
export async function selectTrait(a){
 if(!game.user.isGM||!a.isOwner||a.type!=="character"||busy.has(a.uuid))return;
 busy.add(a.uuid);
 try{
  if(ownedTraits(a).length>=slots(a.system.level))return ui.notifications.warn("No unfilled milestone trait slots.");
  const options=traits.filter(([n])=>!hasTrait(a,slug(n)));
  const key=await choose("Choose milestone trait","<div style='max-height:60vh;overflow:auto'>"+["Combat","Cybertech","Occult","Survival"].map((group,i)=>"<h3>"+group+"</h3>"+traits.slice(i*4,i*4+4).map(([n,d])=>"<label style='display:flex;gap:8px;align-items:start;margin:10px 0'><input type='radio' name='trait' value='"+slug(n)+"' "+(hasTrait(a,slug(n))?"disabled":"")+"><span><strong>"+esc(n)+"</strong>"+(hasTrait(a,slug(n))?" (acquired)":"")+"<br>"+esc(d)+"</span></label>").join("")).join("")+"</div>",h=>h.find("[name=trait]:checked").val(),620);
  if(!key)return;
  const row=options.find(([n])=>slug(n)===key);
  if(!row)return;
  let category=null;
  if(key==="weapons-specialist"){category=await choose("Weapon category","<select name='category'><option>melee</option><option>ranged</option><option>thrown</option></select>",h=>h.find("[name=category]").val());if(!["melee","ranged","thrown"].includes(category))return;}
  if(hasTrait(a,key)||ownedTraits(a).length>=slots(a.system.level))return;
  const [item]=await a.createEmbeddedDocuments("Item",[{name:row[0],type:"feat",img:"icons/svg/upgrade.svg",system:{description:"<p>"+esc(row[1])+"</p>"+(category?"<p>Category: "+category+"</p>":"")},flags:{[scope()]:{catalogKey:"trait-"+key,weaponCategory:category,milestoneTrait:true}}}]);
  try{if(key==="hard-to-kill")await a.update({"system.hitPoints.max":a.system.hitPoints.max+4});}
  catch(e){await item.delete();throw e;}
 }finally{busy.delete(a.uuid);}
}
export function traitRows(a){return ownedTraits(a).map(i=>{const k=i.getFlag(scope(),"catalogKey").slice(6);return {key:k,name:i.name,rule:traits.find(([n])=>slug(n)===k)?.[1],limited:!!limits[k],used:!!uses(a)[k],manual:["overclocked","ghost-protocol","dead-channel","premonition","scavenger"].includes(k)};});}
export async function consume(a,k){
 const lock=a.uuid;if(useLocks.has(lock)||!a.isOwner||!available(a,k))return false;
 useLocks.add(lock);try{await a.setFlag(scope(),"traitUses",{...uses(a),[k]:true});return true;}finally{useLocks.delete(lock);}
}
export async function offer(a,k,description){
 if(!a.isOwner||!available(a,k))return false;
 if(!await choose(traits.find(([n])=>slug(n)===k)[0],"<p>"+esc(description)+"</p>",()=>true))return false;
 return consume(a,k);
}
export async function manualUse(a,k){
 if(!["overclocked","ghost-protocol","dead-channel","premonition","scavenger"].includes(k))return;
 if(await offer(a,k,"Mark this ability used? Resolve the effect with your GM."))await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),content:esc(traits.find(([n])=>slug(n)===k)[0])+": used. Resolve with GM."});
}
export async function resetTraits(a,period){
 if(!game.user.isGM||!a.isOwner)return;
 const next={...uses(a)};for(const [k,v] of Object.entries(limits))if(v===period)next[k]=false;
 await a.setFlag(scope(),"traitUses",next);
}
export function weaponDR(a,item,dr){
 const t=ownedTraits(a).find(i=>i.getFlag(scope(),"catalogKey")==="trait-weapons-specialist");
 return t&&t.getFlag(scope(),"weaponCategory")===item.system.weaponType?.toLowerCase()?Number(dr)-2:dr;
}
export function contextualDR(a,kind,dr){
 const keys={nano:"occult-resonance",hacking:"black-ice",repair:"machine-whisperer",social:"silver-tongue"};
 return keys[kind]&&hasTrait(a,keys[kind])?Number(dr)-2:dr;
}
