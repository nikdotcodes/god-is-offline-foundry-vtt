import test from "node:test";
import assert from "node:assert/strict";
import {validateSceneBundle} from "../module/gio-scenes.js";
const scene=()=>({key:"test",name:"Test",width:1200,height:849,image:"AAAA",walls:[],lights:[],pins:[],tokens:[]});
test("scene bundle validation",()=>{const s=scene();assert.equal(validateSceneBundle({format:"gio-scenes-v1",scenes:[s]}).scenes.length,1);assert.throws(()=>validateSceneBundle({format:"gio-scenes-v1",scenes:[s,s]}));s.walls=[{c:[-1,0,0,0],door:0,state:0}];assert.throws(()=>validateSceneBundle({format:"gio-scenes-v1",scenes:[s]}));});
