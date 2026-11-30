import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const read=p=>fs.readFile(new URL("../"+p,import.meta.url),"utf8");
test("campaign tabs and controls remain reachable",async()=>{
 const html=await read("templates/actor/character-sheet.html");
 for(const id of ["gio","gio-cyberware","gio-medical","gio-corruption"]){
  assert.equal((html.match(new RegExp('data-tab="'+id+'"','g'))??[]).length,2,id);
 }
 for(const action of ["choose","reset-combat","reset-session","catch-up","test","install","reset","use","event","bargain","threshold","reset-rest","stabilise","stabilise-test","tick","clinical","clear","medical","corruption-up","corruption-down"]){
  assert.ok(html.includes('data-action="'+action+'"'),action);
 }
 assert.equal((html.match(/name="system\.injuries"/g)??[]).length,1);
 const manifest=JSON.parse(await read("system.json"));
 assert.ok(manifest.styles.includes("css/gio-sheet.css"));
});
