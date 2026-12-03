import { ask } from "./gio-operations.js";
const scope=()=>game.system.id;
const esc=s=>String(s??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
export const presets=[
 {title:"NETWORK NOTICE",body:"Your connection is being monitored for your convenience."},
 {title:"CORPORATE SERVICE",body:"Your debt remains active. Thank you for your continued existence."},
 {title:"SIGNAL INTERRUPTED",body:"PLEASE DO NOT PRAY."},
 {title:"EMERGENCY BULLETIN",body:"Remain indoors. Await further instructions."}
];
export function broadcastContent(title,body){
 return '<article class="gio-transmission"><div class="gio-transmission-label">IN-WORLD TRANSMISSION // FICTION</div><h3>'+esc(title)+'</h3><p>'+esc(body).replaceAll("\n","<br>")+'</p></article>';
}
export function signalBand(value){return Number(value)>=6?"threshold":Number(value)>=4?"intrusion":Number(value)>=1?"trace":"clear";}
function applyPreference(){
 document.body.classList.toggle("gio-ambient",game.settings.get(scope(),"gioAmbient"));
}
export function registerImmersion(){
 game.settings.register(scope(),"gioAmbient",{name:"GIO visual ambience",hint:"Optional static terminal accents and Corruption-related sheet styling. No flashes or motion.",scope:"client",config:true,type:Boolean,default:false,onChange:applyPreference});
 game.settings.register(scope(),"gioBroadcasts",{name:"GIO fictional broadcasts",hint:"Allow the GM to send in-world chat transmissions. Does not replace player actions.",scope:"world",config:true,type:Boolean,default:true});
 Hooks.once("ready",applyPreference);
 Hooks.on("renderCYCharacterSheet",(app,html)=>{
  const root=html instanceof HTMLElement?html:html?.[0];if(!root)return;
  const strip=root.querySelector(".gio-status-strip");if(!strip)return;
  strip.dataset.signal=signalBand(app.actor.system.corruption);
 });
}
export async function sendBroadcast(){
 if(!game.user.isGM)return;
 if(!game.settings.get(scope(),"gioBroadcasts"))return ui.notifications.warn("Fictional broadcasts are disabled in world settings.");
 const draft=await ask("In-world transmission","<p>Choose a preset or write a custom player-facing message. No GM secrets.</p><label>Preset<select name='preset'><option value='custom'>Custom</option>"+presets.map((p,i)=>"<option value='"+i+"'>"+esc(p.title)+"</option>").join("")+"</select></label><label>Custom title<input name='title' maxlength='100'></label><label>Custom message<textarea name='body' rows='5' maxlength='2000'></textarea></label>",h=>({preset:h.find("[name=preset]").val(),title:String(h.find("[name=title]").val()??"").trim(),body:String(h.find("[name=body]").val()??"").trim()}));
 if(!draft)return;
 const p=draft.preset==="custom"?draft:presets[Number(draft.preset)];
 if(!p||!p.title||!p.body||p.title.length>100||p.body.length>2000)return ui.notifications.warn("Enter a title and message.");
 const content=broadcastContent(p.title,p.body);
 if(!await ask("Send to all players?",content))return;
 if(!game.settings.get(scope(),"gioBroadcasts"))return;
 await ChatMessage.create({speaker:{alias:"GIO // TRANSMISSION"},content,whisper:[],flags:{[scope()]:{fictionalBroadcast:true}}});
}
