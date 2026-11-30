// Import only locally supplied scene data. Public scene documents must never contain GM-only prose.
const scope=()=>game.system.id;
const finite=(v,min,max)=>typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max;
export function validateSceneBundle(data){
 if(data?.format!=="gio-scenes-v1"||!Array.isArray(data.scenes)||!data.scenes.length||data.scenes.length>30)throw Error("Invalid scene bundle.");
 const keys=new Set();
 for(const s of data.scenes){
  if(!s||typeof s.key!=="string"||!/^[-a-z0-9]{1,60}$/.test(s.key)||keys.has(s.key)||typeof s.name!=="string"||!s.name||s.name.length>120||!Number.isInteger(s.width)||!Number.isInteger(s.height)||!finite(s.width,500,6000)||!finite(s.height,500,6000)||typeof s.image!=="string"||s.image.length>6000000||!/^[A-Za-z0-9+/]+={0,2}$/.test(s.image))throw Error("Invalid scene definition.");
  keys.add(s.key);
  for(const k of ["walls","lights","pins","tokens"])if(!Array.isArray(s[k])||s[k].length>500)throw Error("Invalid scene elements.");
  const point=(x,y)=>finite(x,0,s.width)&&finite(y,0,s.height);
  for(const w of s.walls)if(!Array.isArray(w.c)||w.c.length!==4||!point(w.c[0],w.c[1])||!point(w.c[2],w.c[3])||w.c[0]===w.c[2]&&w.c[1]===w.c[3]||![0,1].includes(w.door)||![0,1,2].includes(w.state))throw Error("Invalid wall.");
  for(const l of s.lights)if(!point(l.x,l.y)||!finite(l.dim,0,100)||!finite(l.bright,0,l.dim)||!/^#[0-9a-f]{6}$/i.test(l.color))throw Error("Invalid light.");
  for(const p of s.pins)if(!point(p.x,p.y)||typeof p.journal!=="string"||!/^gm:[-a-z0-9]+$/.test(p.journal))throw Error("Invalid journal pin.");
  for(const t of s.tokens)if(!point(t.x,t.y)||typeof t.enemy!=="string"||!/^[-a-z0-9]+$/.test(t.enemy))throw Error("Invalid enemy token.");
 }
 return data;
}
async function chooseFile(){return new Promise(resolve=>{const i=document.createElement("input");i.type="file";i.accept=".json,application/json";i.addEventListener("change",()=>resolve(i.files?.[0]??null),{once:true});i.addEventListener("cancel",()=>resolve(null),{once:true});i.click();});}
async function uploadImage(s){
 const bytes=Uint8Array.from(atob(s.image),c=>c.charCodeAt(0));
 if(bytes[0]!==0x52||bytes[1]!==0x49||bytes[2]!==0x46||bytes[3]!==0x46||String.fromCharCode(...bytes.slice(8,12))!=="WEBP")throw Error("Map must be WebP.");
 const picker=foundry.applications?.apps?.FilePicker?.implementation??globalThis.FilePicker;
 if(!picker?.upload)throw Error("Foundry FilePicker upload is unavailable.");
 const directory="worlds/"+game.world.id;
 const file=new File([bytes],"gio-"+s.key+".webp",{type:"image/webp"});
 const result=await picker.upload("data",directory,file,{}, {notify:false});
 if(!result?.path)throw Error("Map upload failed.");
 return result.path;
}
// V14 stores background images on embedded Level documents, not Scene.background.
export async function assignSceneBackground(scene,src){
 const levels=scene.getEmbeddedCollection("Level");
 const level=levels.contents?.[0]??Array.from(levels.values())[0];
 if(level){
  await scene.updateEmbeddedDocuments("Level",[{_id:level.id,"background.src":src}]);
 }else{
  await scene.createEmbeddedDocuments("Level",[{name:"Ground",elevation:{bottom:0,top:10},background:{src}}]);
 }
 const saved=scene.getEmbeddedCollection("Level");
 const first=saved.contents?.[0]??Array.from(saved.values())[0];
 if(first?.background?.src!==src)throw Error("Background path was not saved for "+scene.name);
}
export async function repairSceneBackgrounds(){
 if(!game.user.isGM)throw Error("GM only.");
 const file=await chooseFile();if(!file)return;
 if(file.size>25000000)throw Error("Scene bundle exceeds 25 MB.");
 const data=validateSceneBundle(JSON.parse(await file.text()));
 let repaired=0;const errors=[];
 for(const s of data.scenes){
  const scene=game.scenes.find(x=>x.getFlag(scope(),"sceneKey")===s.key);
  if(!scene)continue;
  try{const src=await uploadImage(s);await assignSceneBackground(scene,src);repaired++;}
  catch(e){errors.push(s.name+": "+e.message);console.error("GIO background repair",s.name,e);}
 }
 if(errors.length)ui.notifications.error("Repaired "+repaired+" backgrounds. Failed: "+errors.join("; "),{permanent:true});
 else ui.notifications.info("Repaired "+repaired+" scene backgrounds. Reopen the scenes to inspect.");
}

async function resolveEnemies(keys){
 const out=new Map();if(!keys.size)return out;
 const pack=game.packs.get("world.gio-enemies");if(!pack)throw Error("Import private GM journals and enemies before scenes.");
 const docs=await pack.getDocuments();
 for(const key of keys){
  let a=game.actors.find(x=>x.getFlag(scope(),"sceneEnemyKey")===key);
  if(!a){const source=docs.find(x=>x.getFlag(scope(),"catalogKey")==="enemy-"+key);if(!source)throw Error("Missing enemy: "+key);
   const d=source.toObject();delete d._id;delete d.folder;delete d._stats;d.ownership={default:0};d.flags={...d.flags,[scope()]:{...d.flags?.[scope()],sceneEnemyKey:key}};a=await Actor.create(d);}
  out.set(key,a);
 }
 return out;
}
export async function importScenes(){
 if(!game.user.isGM)throw Error("GM only.");
 const file=await chooseFile();if(!file)return;
 if(file.size>25000000)throw Error("Scene bundle exceeds 25 MB.");
 const data=validateSceneBundle(JSON.parse(await file.text()));
 const pending=data.scenes.filter(s=>!game.scenes.some(x=>x.getFlag(scope(),"sceneKey")===s.key));
 const actors=await resolveEnemies(new Set(pending.flatMap(s=>s.tokens.map(t=>t.enemy))));
 let folder=game.folders.find(f=>f.type==="Scene"&&f.getFlag(scope(),"sceneFolder"));
 if(!folder)folder=await Folder.create({name:"GIO — Adventure Scenes",type:"Scene",flags:{[scope()]:{sceneFolder:true}}});
 let created=0;
 for(const s of pending){
  const src=await uploadImage(s);
  const notes=s.pins.map(p=>{const j=game.journal.find(x=>x.getFlag(scope(),"campaignJournalKey")===p.journal);if(!j)throw Error("Missing journal "+p.journal);return {x:p.x,y:p.y,entryId:j.id,text:"Reference",iconSize:32,texture:{src:"icons/svg/book.svg"}};});
  const tokens=[];
  for(const t of s.tokens){const a=actors.get(t.enemy);const token=await a.getTokenDocument({x:t.x,y:t.y,hidden:true,actorLink:false});const d=token.toObject();delete d._id;tokens.push(d);}
  const scene=await Scene.create({name:s.name,folder:folder.id,active:false,navigation:false,width:s.width,height:s.height,padding:0,grid:{type:0,size:70,distance:5,units:"ft"},tokenVision:!!s.interior,fog:{exploration:!!s.interior},environment:{darknessLevel:s.interior?0.25:0},flags:{[scope()]:{sceneKey:s.key}}});
  try{
   await assignSceneBackground(scene,src);
   if(s.walls.length)await scene.createEmbeddedDocuments("Wall",s.walls.map(w=>({c:w.c,door:w.door,ds:w.state})));
   if(s.lights.length)await scene.createEmbeddedDocuments("AmbientLight",s.lights.map(l=>({x:l.x,y:l.y,config:{dim:l.dim,bright:l.bright,color:l.color,alpha:0.35}})));
   if(notes.length)await scene.createEmbeddedDocuments("Note",notes);
   if(tokens.length)await scene.createEmbeddedDocuments("Token",tokens);
  }catch(e){await scene.delete();throw e;}
  created++;
 }
 ui.notifications.info("Scenes: "+created+" created, "+(data.scenes.length-pending.length)+" already present. Review before activation.");
}
