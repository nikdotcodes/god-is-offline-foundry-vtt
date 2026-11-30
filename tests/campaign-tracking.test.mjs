import test from "node:test";
import assert from "node:assert/strict";
import {trackingDefaults,boundedClock,publicContract} from "../module/gio-campaign-tracking.js";
test("tracking defaults are independent and contain seven unnamed servers",()=>{const a=trackingDefaults(),b=trackingDefaults();assert.equal(a.servers.length,7);a.servers[0].name="changed";assert.equal(b.servers[0].name,"Server 1");});
test("clock bounds",()=>{assert.equal(boundedClock(-1,4),0);assert.equal(boundedClock(5,4),4);assert.equal(boundedClock(2,4),2);});
test("public contract excludes secret notes and metadata",()=>{assert.deepEqual(publicContract({id:"a",name:"Job",status:"Available",description:"Public",reward:"100",notes:"Secret"}),{name:"Job",status:"Available",description:"Public",reward:"100"});});
