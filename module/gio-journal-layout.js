// Journal enhancements. Images live in permission-controlled journal pages, not public asset URLs.
const scope=()=>game.system.id;
const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const gmOnly=()=>{if(!game.user.isGM)throw Error("GM only.");};
const keyOf=j=>j.getFlag(scope(),"campaignJournalKey");
const privateOwnership=d=>!(d.ownership.default>0)&&!Object.entries(d.ownership).some(([id,n])=>id!=="default"&&n>0&&!game.users.get(id)?.isGM);
const imageFlag="journalImage";
const formatFlag="journalLayoutVersion";

// Only reformat plain paragraphs; never touch rich text, manual notes in other journals, or image pages.
export function formatPlainParagraphs(content,title){
 const parsed=new DOMParser().parseFromString(content,"text/html");
 const nodes=[...parsed.body.childNodes].filter(n=>n.nodeType!==3||n.textContent.trim());
 if(!nodes.length||nodes.some(n=>n.nodeType!==1||n.tagName!=="P"||n.attributes.length||n.children.length))return null;
 const paragraphs=nodes.map(n=>n.textContent);
 const lines=[];
 for(const p of paragraphs){
  if(!p.trim())continue;
  // Group numbered trauma outcomes and other explicit colon-separated records.
  const pieces=p.split(/(?<=\.)\s+(?=(?:[0-9]+:|[A-Z][A-Za-z -]{2,32}:|[A-Z][A-Za-z -]{2,32} \([0-9]+¤\):))/);
  if(pieces.length>=3){
   const rows=pieces.map(x=>{const m=x.match(/^([^:]{1,55}):\s*(.+)$/s);return m?[m[1],m[2]]:null;});
   let run=[];
   const flush=()=>{if(run.length>1)lines.push("<table><thead><tr><th>Reference</th><th>Details</th></tr></thead><tbody>"+run.map(([a,b])=>"<tr><th>"+esc(a)+"</th><td>"+esc(b)+"</td></tr>").join("")+"</tbody></table>");else if(run.length)lines.push("<p><strong>"+esc(run[0][0])+":</strong> "+esc(run[0][1])+"</p>");run=[];};
   pieces.forEach((x,i)=>{if(rows[i])run.push(rows[i]);else{flush();lines.push("<p>"+esc(x)+"</p>");}});flush();
  }else if(p.length>270){
   const sentences=p.split(/(?<=\.)\s+(?=[A-Z])/);
   for(let i=0;i<sentences.length;i+=2)lines.push("<p>"+esc(sentences.slice(i,i+2).join(" "))+"</p>");
  }else lines.push("<p>"+esc(p)+"</p>");
 }
 return '<h2>'+esc(title)+'</h2>'+lines.join("");
}
export async function updateJournalFormatting(){
 gmOnly();let changed=0,skipped=0;
 for(const j of game.journal){
  if(!/^(player|gm):/.test(keyOf(j)??""))continue;
  for(const p of j.pages){
   if(p.type!=="text"||p.getFlag(scope(),imageFlag)||p.getFlag(scope(),formatFlag)){skipped++;continue;}
   const html=formatPlainParagraphs(p.text.content??"",p.name);
   if(!html){skipped++;continue;}
   await p.update({"text.content":html,["flags."+scope()+"."+formatFlag]:1});changed++;
  }
 }
 ui.notifications.info("GIO layout: "+changed+" pages formatted, "+skipped+" untouched.");
}
async function pickJSON(){
 return new Promise(resolve=>{
  const input=document.createElement("input");input.type="file";input.accept=".json,application/json";
  input.addEventListener("change",()=>resolve(input.files?.[0]??null),{once:true});
  input.addEventListener("cancel",()=>resolve(null),{once:true});input.click();
 });
}
function validateImage(i){
 if(!i||typeof i.key!=="string"||!/^[a-z0-9-]{1,100}$/.test(i.key)||typeof i.title!=="string"||typeof i.target!=="string"||!["player","gm","handout"].includes(i.visibility)||i.mime!=="image/webp"||typeof i.data!=="string"||i.data.length>1500000||!/^[A-Za-z0-9+/]+={0,2}$/.test(i.data))throw Error("Invalid image record.");
 if(i.visibility==="player"&&!i.target.startsWith("player:"))throw Error("Invalid player image target.");
 if(i.visibility==="handout"&&!i.target.startsWith("gm:handout-"))throw Error("Invalid handout target.");
 if(i.visibility==="gm"&&(!i.target.startsWith("gm:")||i.target.startsWith("gm:handout-")))throw Error("Invalid private image target.");
 if(i.create!==undefined&&(typeof i.create!=="string"||i.visibility==="player"||!(i.target.startsWith("gm:visual-")||i.target.startsWith("gm:handout-map-"))))throw Error("Invalid new journal target.");
 const bytes=atob(i.data);
 if(bytes.slice(0,4)!=="RIFF"||bytes.slice(8,12)!=="WEBP")throw Error("Invalid WebP data.");
}
async function privateFolder(){
 let folder=game.folders.find(f=>f.type==="JournalEntry"&&f.getFlag(scope(),"campaignJournalFolder")==="gm");
 if(!folder)folder=await Folder.create({name:"GIO — GM ONLY",type:"JournalEntry",flags:{[scope()]:{campaignJournalFolder:"gm"}}});
 return folder;
}
export async function importJournalImages(){
 gmOnly();const file=await pickJSON();if(!file)return;
 if(file.size>20000000)throw Error("Image bundle exceeds 20 MB.");
 const data=JSON.parse(await file.text());
 if(data.format!=="gio-journal-images-v1"||!Array.isArray(data.images)||!data.images.length||data.images.length>100)throw Error("Invalid journal image bundle.");
 const keys=new Set();
 for(const i of data.images){validateImage(i);if(keys.has(i.key))throw Error("Duplicate image key.");keys.add(i.key);}
 let created=0,skipped=0,missing=[];
 for(const i of data.images){
  let j=game.journal.find(e=>keyOf(e)===i.target);
  if(!j&&i.create){const folder=await privateFolder();j=await JournalEntry.create({name:i.create,folder:folder.id,ownership:{default:0},flags:{[scope()]:{campaignJournalKey:i.target}}});}
  if(!j){missing.push(i.target);continue;}
  if(i.visibility==="gm"&&!privateOwnership(j))throw Error("Private image target is shared: "+j.name);
  if(j.pages.some(p=>p.getFlag(scope(),imageFlag)?.key===i.key)){skipped++;continue;}
  // Each image occupies its own page, keeping individual documents small.
  await j.createEmbeddedDocuments("JournalEntryPage",[{name:i.title,type:"text",ownership:{default:i.visibility==="gm"?0:CONST.DOCUMENT_OWNERSHIP_LEVELS.INHERIT},text:{format:CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML,content:"<p>GIO illustrated resource. Image is displayed by the campaign system.</p>"},flags:{[scope()]:{[imageFlag]:{key:i.key,mime:i.mime,data:i.data}}}}]);created++;
 }
 ui.notifications.info("GIO imagery: "+created+" added, "+skipped+" already present.");
 if(missing.length)ui.notifications.warn("Install missing journals first: "+[...new Set(missing)].join(", "));
}
function mountImage(page,root){
 if(!page||!root||!page.testUserPermission(game.user,CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER))return;
 const image=page.getFlag(scope(),imageFlag);
 if(!image||image.mime!=="image/webp"||root.querySelector("img.gio-journal-image"))return;
 const img=document.createElement("img");img.className="gio-journal-image";img.alt=page.name;img.style.cssText="display:block;width:100%;height:auto;border:0;margin:0 auto;";
 // Data URL exists only in the authorised client's DOM, not in saved journal HTML.
 img.src="data:image/webp;base64,"+image.data;
 const content=root.querySelector(".journal-page-content, .journal-page-content-wrapper, .page-content")??root;
 content.append(img);
}
const htmlRoot=html=>html instanceof HTMLElement?html:html?.[0];
export function registerJournalImages(){
 for(const event of ["renderJournalEntryPageSheet","renderJournalEntryPageTextSheet","renderJournalTextPageSheet","renderJournalPageSheet"]){
  Hooks.on(event,(app,html)=>{const page=app.document??app.object;const root=htmlRoot(html);if(page?.documentName==="JournalEntryPage")mountImage(page,root);});
 }
 for(const event of ["renderJournalEntrySheet","renderJournalSheet"]){
  Hooks.on(event,(app,html)=>{
   const journal=app.document??app.object,root=htmlRoot(html);
   if(!journal?.pages||!root)return;
   const scan=()=>{
    for(const node of root.querySelectorAll("[data-page-id]")){
     // Avoid navigation links: mount only in content articles/sections.
     if(!node.matches("article,section,.journal-entry-page,.journal-page"))continue;
     mountImage(journal.pages.get(node.dataset.pageId),node);
    }
   };
   scan();
   const observer=new MutationObserver(scan);observer.observe(root,{childList:true,subtree:true});
   if(app._gioImageObserver)app._gioImageObserver.disconnect();
   app._gioImageObserver=observer;
  });
 }
 for(const event of ["closeJournalEntrySheet","closeJournalSheet"])Hooks.on(event,app=>app._gioImageObserver?.disconnect());
}
// Explicit preview fallback independent of journal rendering hooks.
export async function previewJournalImages(journal){
 gmOnly();if(!journal)throw Error("Select a journal.");
 const pages=journal.pages.filter(p=>p.getFlag(scope(),imageFlag));
 if(!pages.length)throw Error("This journal has no imported images.");
 const dialog=new Dialog({title:journal.name,content:"<div class='gio-image-preview' style='max-height:70vh;overflow:auto'></div>",buttons:{close:{label:"Close"}},render:html=>{
  const root=htmlRoot(html)?.querySelector(".gio-image-preview");if(!root)return;
  for(const p of pages){const section=document.createElement("section");const h=document.createElement("h3");h.textContent=p.name;section.append(h);root.append(section);mountImage(p,section);}
 }},{width:850,resizable:true});dialog.render(true);
}
