import test from "node:test";
import assert from "node:assert/strict";
import {succeeds,unarmouredSoak,recoveryUpdate,corruptionUpdate,traumaTick} from "../module/gio-rules.mjs";
test("natural 1 and 20 regardless of modifier",()=>{assert.equal(succeeds(1,5,4),false);assert.equal(succeeds(20,16,18),true);assert.equal(succeeds(16,20,21),false);assert.equal(succeeds(12,12,12),true);});
test("plating only unarmoured",()=>{assert.equal(unarmouredSoak({},true),"");assert.equal(unarmouredSoak(null,true),"1d2");assert.equal(unarmouredSoak(null,false),"");});
test("stable recovery clears trauma only above zero",()=>{assert.deepEqual(recoveryUpdate({traumaState:"stable",hitPoints:{value:0,max:5}},9),{"system.hitPoints.value":5,"system.traumaState":"none","system.traumaRounds":0});assert.equal(recoveryUpdate({traumaState:"dying",hitPoints:{value:0,max:5}},4),null);assert.deepEqual(recoveryUpdate({traumaState:"stable",hitPoints:{value:-3,max:5}},2),{"system.hitPoints.value":-1});});
test("corruption threshold bounds",()=>{assert.equal(corruptionUpdate(5,1),6);assert.throws(()=>corruptionUpdate(5,2));assert.equal(corruptionUpdate(1,-3),0);assert.throws(()=>corruptionUpdate(3,0.5));});
test("trauma countdown",()=>{assert.deepEqual(traumaTick({traumaState:"dying",traumaRounds:1}),{"system.traumaRounds":0,"system.traumaState":"dead"});assert.deepEqual(traumaTick({traumaState:"shock",traumaRounds:1}),{"system.traumaRounds":0,"system.traumaState":"none","system.hitPoints.value":1});assert.equal(traumaTick({traumaState:"stable"}),null);});
