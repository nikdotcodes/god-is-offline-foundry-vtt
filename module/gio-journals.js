import { formatPlainParagraphs } from "./gio-journal-layout.js";
import { validateEnemies, installPrivateEnemies } from "./gio-catalogues.js";
// Campaign journal installer. No GM secrets are distributed in this source.
const playerJournals = [
 {key:"handbook",name:"GIO — Player Handbook",pages:[
 {title:"Welcome to Cy",body:"GOD_IS_OFFLINE is a cyberpunk horror campaign for 3–4 punks. Take contracts, manage debts, investigate strange technology and choose who you trust. The campaign is intended for roughly 6–12 sessions. Standard CY_BORG rules apply unless explicitly replaced. PLEASE DO NOT PRAY."},
 {title:"Character creation and progression",body:"Starting HP = maximum of your class's starting HP die + Toughness, minimum 5. Start at level 1. The GM awards party milestones up to level 6. Each new level gives D4 permanent maximum HP and the same increase to current HP. At levels 2, 4 and 6 choose one ability to increase by 1 (advancement cap +4); increasing Toughness also adds 1 HP. At levels 3 and 5 choose a permanent trait, without duplicates. Replacement PCs start at the current party level."},
 {title:"Recovery and Critical Trauma",body:"Short rest: 10 minutes, +3 HP, once between encounters. Full night's rest with food and water: +5 HP. Medical supplies follow core rules. Clinical treatment restores full HP; permanent injuries may require further care. At 0 HP or below, roll D6 Critical Trauma unless negative maximum HP is reached (instant death). 1: death. 2: dying, stabilise within D4 rounds. 3: permanent injury and unconscious. 4: unconscious until medical treatment. 5: incapacitated D4 rounds then 1 HP. 6: immediately 1 HP. Stabilisation leaves you unconscious at 0 HP. GM adjudicates treatment and timing."},
 {title:"Corruption",body:"Corruption measures entanglement with unnatural technology, not morality or sanity. Ordinary cyberware and standard Nano Powers do not automatically cause it. Stages: 0 Uninfected; 1 Whisper; 2 Mark; 3 Connection; 4 Intrusion; 5 Vessel; 6 Threshold. Voluntary dangerous connections and bargains may increase it. The GM warns before voluntary gains. Normal rest and advancement do not remove it. At Threshold, player agency remains intact."},
 {title:"Downtime and debt",body:"When time permits, choose two downtime activities per major contract: recover, work (D4 × 100¤), investigate, scavenge, shop, upgrade, socialise, lay low or seek treatment. Core debt rules remain. Creditors may demand money, favours or consequences. Discuss intended purchases and activities with the GM."}
 ]},
 {key:"traits",name:"GIO — Character Traits",pages:[
 {title:"Combat",body:"Hard to Kill: +4 maximum HP. Combat Reflexes: once per combat reduce defence DR by 4. Weapons Specialist: choose a weapon category; attacks with it have DR reduced by 2. Overclocked: once per session take an additional action during your combat turn."},
 {title:"Cybertech",body:"Black ICE: resist hostile hacking at DR−2. Pain Editor: once per session reduce incoming damage by D6. Ghost Protocol: once per session reroll a failed stealth test. Machine Whisperer: repair or modify technology at DR−2."},
 {title:"Occult",body:"Occult Resonance: Nano Power activation DR−2. Dead Channel: once per session ask a nearby digital Echo one question within its knowledge. Glitch Magnet: +1 Glitch at normal refresh. Premonition: once per session ask the GM about immediate hidden danger, if any."},
 {title:"Survival",body:"Street Surgeon: medical supplies you administer heal +2 HP. Scavenger: once per session reroll a loot-table result. Death Defiant: once per session reroll Critical Trauma, accepting the second result. Silver Tongue: bargaining and persuasion DR−2. Permanent trait DR reductions do not stack on the same test. Trait effects are currently adjudicated manually."}
 ]},
 {key:"cyberware",name:"GIO — Conventional Cyberware",pages:[
 {title:"Implant catalogue",body:"Predator Optics (1200¤): see in darkness, sight-based perception DR−2. Reflex Accelerator (2500¤): once per combat reroll failed defence. Subdermal Plating (2000¤): unarmoured damage reduction D2, does not stack with worn armour. Emergency Cardiopump (3000¤): once per mission reroll Critical Trauma and accept second result. Industrial Muscle Grafts (1800¤): lifting, breaking and forcing DR−2. Neural Coprocessor (2200¤): once per session reroll Knowledge. Prices are provisional; installation typically 200–500¤. Effects currently manual."}
 ]},
 {key:"session-zero",name:"GIO — Character Creation & Crew",pages:[
 {title:"Session Zero",body:"Discuss boundaries, tone, availability and expectations. Create characters together. Decide something you owe, someone you care about and something you desperately want. Connect each character to at least one other crew member. Prior CY_BORG experience is not required."},
 {title:"Motivations and connections",body:"D6 motivations: 1 freedom, 2 revenge, 3 family, 4 identity, 5 perfection, 6 redemption. D6 connections: 1 failed contract, 2 saved a life, 3 shared creditor, 4 same neighbourhood, 5 shared secret, 6 escaped a facility. Choose or roll."}
 ]},
 {key:"cy",name:"GIO — Welcome to Cy",pages:[
 {title:"The Rust",body:"A neglected district of scavengers, workers and mercenaries. The Dead Pixel is a neutral bar in a telecom basement. BOLT tends the bar. PATCH runs the Meat Patch clinic. RAT-9 trades salvage. Scrap Row and Ghost Yard are local landmarks. Other districts include the Ivory Sector and Drowned Grid."},
 {title:"Dead Pixel house rules",body:"No killing. No selling patron information. No corporate surveillance. Honour payment. Never connect unknown technology."}
 ]}
];

function escapeHtml(value) {
 return String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
}
async function installJournals(journals, privateContent) {
 if (!game.user.isGM) throw Error("GM only.");
 if (!Array.isArray(journals) || !journals.length) throw Error("No journals supplied.");
 const keys = new Set();
 for (const j of journals) {
  if (typeof j.key !== "string" || !j.key || keys.has(j.key) || typeof j.name !== "string" || !Array.isArray(j.pages) || !j.pages.length || j.pages.some(p=>typeof p.title!=="string" || typeof p.body!=="string")) throw Error("Invalid journal bundle.");
  keys.add(j.key);
 }
 const scope = game.system.id;
 const kind = privateContent ? "gm" : "player";
 const folderName = privateContent ? "GIO — GM ONLY" : "GIO — Player Resources";
 let folder = game.folders.find(f=>f.type==="JournalEntry" && f.getFlag(scope,"campaignJournalFolder")===kind);
 if (!folder) folder = await Folder.create({name:folderName,type:"JournalEntry",flags:{[scope]:{campaignJournalFolder:kind}}});
 const level = privateContent ? CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE : CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER;
 let created=0, skipped=0;
 for (const j of journals) {
  const key=kind+":"+j.key;
  if (game.journal.some(e=>e.getFlag(scope,"campaignJournalKey")===key)) {skipped++;continue;}
  await JournalEntry.create({
   name:j.name,folder:folder.id,ownership:{default:level},
   flags:{[scope]:{campaignJournalKey:key}},
   pages:j.pages.map(p=>({name:p.title,type:"text",flags:{[scope]:{journalLayoutVersion:1}},ownership:{default:CONST.DOCUMENT_OWNERSHIP_LEVELS.INHERIT},text:{format:CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML,content:formatPlainParagraphs("<p>"+escapeHtml(p.body).replaceAll("\n","</p><p>")+"</p>",p.title)??"<p>"+escapeHtml(p.body).replaceAll("\n","</p><p>")+"</p>"}}))
  });
  created++;
 }
 ui.notifications.info("GIO journals: "+created+" created, "+skipped+" already installed.");
 return {created,skipped};
}
export async function installPlayerJournals(){return installJournals(playerJournals,false);}
export async function importPrivateGMJournals(){
 if (!game.user.isGM) throw Error("GM only.");
 const file = await new Promise(resolve=>{
  const input=document.createElement("input");
  input.type="file";input.accept=".json,application/json";
  input.addEventListener("change",()=>resolve(input.files?.[0]??null),{once:true});
  input.addEventListener("cancel",()=>resolve(null),{once:true});
  input.click();
 });
 if (!file) return;
 const data=JSON.parse(await file.text());
 if(data.format!=="gio-gm-journals-v1") throw Error("Unrecognised GM journal format.");
 if(data.enemies!==undefined)validateEnemies(data.enemies);
 const result=await installJournals(data.journals,true);
 if(data.enemies!==undefined)await installPrivateEnemies(data.enemies);
 return result;
}
