import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { legacyDefaults,makeModels } from "../module/data/gio-models.mjs";
class Field{constructor(options){this.options=options;}}
class SchemaField extends Field{constructor(fields){super({});this.fields=fields;}}
globalThis.foundry={abstract:{TypeDataModel:class{}},data:{fields:{SchemaField,NumberField:class NumberField extends Field{},StringField:class StringField extends Field{},HTMLField:class HTMLField extends Field{},BooleanField:class BooleanField extends Field{}}}};
const models=makeModels();
const manifest=JSON.parse(await fs.readFile(new URL("../system.json",import.meta.url)));
function check(fields,defaults){
 assert.deepEqual(Object.keys(fields),Object.keys(defaults));
 for(const [k,v] of Object.entries(defaults)){
  if(v!==null&&typeof v==="object")check(fields[k].fields,v);
  else assert.deepEqual(fields[k].options.initial,v);
 }
}
test("all native types match manifest and legacy defaults",()=>{
 for(const kind of ["Actor","Item"]){
  assert.deepEqual(Object.keys(models[kind]),Object.keys(manifest.documentTypes[kind]));
  for(const [type,m] of Object.entries(models[kind]))check(m.defineSchema(),legacyDefaults[kind][type]);
 }
});
test("homebrew bounds and negative current HP",()=>{
 const s=models.Actor.character.defineSchema();
 assert.equal(s.level.options.max,6);assert.equal(s.level.options.min,1);
 assert.equal(s.corruption.options.min,0);assert.equal(s.corruption.options.max,6);
 assert.equal(s.traumaRounds.options.min,0);
 assert.equal(s.hitPoints.fields.value.options.min,undefined);
 assert.equal(models.Item.app.defineSchema().cyberdeckId.options.nullable,true);
});
