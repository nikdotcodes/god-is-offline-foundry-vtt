import test from "node:test";
import assert from "node:assert/strict";
import {assignSceneBackground} from "../module/gio-scenes.js";
test("existing level background updated without replacing embedded documents",async()=>{
 const level={id:"level1",background:{src:null}};const scene={name:"Test",getEmbeddedCollection:()=>({contents:[level]}),updateEmbeddedDocuments:async(type,rows)=>{assert.equal(type,"Level");assert.deepEqual(rows,[{_id:"level1","background.src":"map.webp"}]);level.background.src=rows[0]["background.src"];}};
 await assignSceneBackground(scene,"map.webp");
});
test("create level if none exists",async()=>{const levels=[];const scene={name:"Test",getEmbeddedCollection:()=>({contents:levels}),createEmbeddedDocuments:async(type,rows)=>{assert.equal(type,"Level");levels.push(...rows);}};await assignSceneBackground(scene,"map.webp");assert.equal(levels[0].background.src,"map.webp");});
