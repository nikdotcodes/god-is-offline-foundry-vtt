import test from "node:test";import assert from "node:assert/strict";import {broadcastContent,signalBand,presets} from "../module/gio-immersion.js";
test("broadcast escapes player text",()=>{const s=broadcastContent("<img>","<script>\nhello");assert.ok(!s.includes("<script>"));assert.ok(s.includes("&lt;script&gt;"));assert.ok(s.includes("FICTION"));});
test("signal bands and presets",()=>{assert.deepEqual([0,1,3,4,5,6].map(signalBand),["clear","trace","trace","intrusion","intrusion","threshold"]);assert.equal(presets.length,4);});
