// Build a separate Foundry system, without modifying the upstream checkout.
// Run from any directory: node scripts/build-standalone.mjs
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { compilePack, extractPack } from "@foundryvtt/foundryvtt-cli";
import { ClassicLevel } from "classic-level";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "dist", "god-is-offline");
const manifest = JSON.parse(await fs.readFile(path.join(root, "system.json"), "utf8"));
const oldId = "cy-borg", newId = "god-is-offline";
if (manifest.id !== oldId && manifest.id !== newId) throw new Error("Unexpected input system ID");
const temp = await fs.mkdtemp(path.join(os.tmpdir(), "gio-build-"));
const stage = path.join(temp, newId);
await fs.mkdir(stage);
const parts = ["CHANGELOG.md", "LICENSE.CB3PL", "LICENSE.MIT", "README.md", "GIO-RELEASE.md", "system.json", "assets", "css", "lang", "module", "packs", "templates"];
function rewriteText(text) {
  // Preserve actual upstream filenames, but change all namespaces and asset roots.
  return text.replace(/cy-borg(?!\.(?:js|css|scss)(?:\b|\.map))/g, newId);
}
async function walk(dir) {
  const list = [];
  for (const entry of await fs.readdir(dir, {withFileTypes:true})) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) list.push(...await walk(file));
    else if (entry.isFile()) list.push(file);
  }
  return list;
}
function rewriteValue(value) {
  if (typeof value === "string") return rewriteText(value);
  if (Array.isArray(value)) return value.map(rewriteValue);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k,v]) => [rewriteText(k), rewriteValue(v)]));
  }
  return value;
}
try {
  for (const part of parts) await fs.cp(path.join(root,part),path.join(stage,part),{recursive:true});
  for (const dir of ["css","lang","module","templates"]) {
    for (const file of await walk(path.join(stage,dir))) {
      if (!/\.(?:js|mjs|css|map|html|json)$/.test(file)) continue;
      const text = await fs.readFile(file,"utf8");
      await fs.writeFile(file,rewriteText(text));
    }
  }
  const next = rewriteValue(manifest);
  next.id = newId;
  next.title = manifest.title;
  next.version = manifest.version;
  next.url = "https://github.com/nikdotcodes/god-is-offline-foundry-vtt";
  delete next.manifest;
  delete next.download;
  // Manifest compatibility reflects the GM's reported V14 acceptance.
  await fs.writeFile(path.join(stage,"system.json"), JSON.stringify(next,null,2)+"\n");
  for (const pack of next.packs) {
    const packPath = path.resolve(stage,pack.path);
    if (!packPath.startsWith(path.join(stage,"packs")+path.sep)) throw Error("Unexpected pack path");
    const unpacked = path.join(temp,"source",pack.name);
    const rebuilt = path.join(temp,"rebuilt",pack.name);
    await fs.mkdir(unpacked,{recursive:true});
    await fs.mkdir(path.dirname(rebuilt),{recursive:true});
    console.log("Checking pack:", pack.name);
    const current = (await fs.readFile(path.join(packPath,"CURRENT"),"utf8")).trim();
    if (!/^MANIFEST-\d+$/.test(current)) throw Error("Invalid CURRENT for "+pack.name);
    try {
      await fs.access(path.join(packPath,current));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      console.warn("Missing "+current+" in "+pack.name+"; attempting recovery on staged copy only.");
      await ClassicLevel.repair(packPath);
    }
    const db = new ClassicLevel(packPath,{createIfMissing:false});
    try { await db.open(); } catch(error) {
      throw new Error("Cannot open "+pack.name+": "+error.message,{cause:error});
    } finally { await db.close(); }
    await extractPack(packPath,unpacked,{log:true,documentType:pack.type});
    const files = (await walk(unpacked)).filter(f=>f.endsWith(".json"));
    if (!files.length) throw Error("Empty extracted pack: "+pack.name);
    for (const file of files) {
      const data = JSON.parse(await fs.readFile(file,"utf8"));
      const rewritten = rewriteValue(data);
      await fs.writeFile(file,JSON.stringify(rewritten,null,2)+"\n");
    }
    await compilePack(unpacked,rebuilt,{log:true,recursive:true});
    // Round-trip check before replacing staged binary data.
    const check = path.join(temp,"check",pack.name);
    await fs.mkdir(check,{recursive:true});
    await extractPack(rebuilt,check,{documentType:pack.type});
    const ids = async dir => (await Promise.all((await walk(dir)).filter(f=>f.endsWith(".json")).map(async f=>{
      const data=JSON.parse(await fs.readFile(f,"utf8"));
      if (!data._id) throw Error("Missing document ID in "+f);
      return data._id;
    }))).sort();
    if (JSON.stringify(await ids(unpacked)) !== JSON.stringify(await ids(check))) throw Error("Pack IDs changed: "+pack.name);
    await fs.rm(packPath,{recursive:true,force:true});
    await fs.rename(rebuilt,packPath);
    console.log("Migrated pack:",pack.name,files.length);
  }
  await fs.mkdir(path.dirname(out),{recursive:true});
  // Refuse to overwrite an existing build.
  try { await fs.stat(out); throw Error("Output already exists: "+out+"; move it aside first."); } catch(e) { if(e.code!=="ENOENT") throw e; }
  await fs.cp(stage,out,{recursive:true,errorOnExist:true,force:false});
  console.log("Standalone system built at",out);
} finally {
  await fs.rm(temp,{recursive:true,force:true});
}
