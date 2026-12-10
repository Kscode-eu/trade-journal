// Run with Node 22.6+: node --experimental-strip-types apps/web/scripts/check-gold-dashboard.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyze, offset, pearson } from "../src/lib/gold-dashboard.ts";
const { rows } = JSON.parse(
  readFileSync(new URL("../public/research/gold-china/download.json", import.meta.url), "utf8"),
);
const full = analyze(rows, "2008-01", "2026-10", "forward", 3);
const levels = analyze(rows, "2008-01", "2026-10", "levels", 3);
assert.equal(full.points.length, 211);
assert.equal(levels.rank[0].key, "china");
assert.equal(levels.rank[0].r.toFixed(3), "0.795");
assert.equal(full.rank.find((p) => p.key === "china").r.toFixed(3), "0.022");
assert.equal(pearson(Array(15).fill([0, 5])), null);
// A hole in the calendar must not turn a four-month horizon into a three-month one.
const gapped = analyze(
  rows.filter((r) => r.date !== "2026-06"),
  "2026-09",
  "2026-09",
  "forward",
  3,
);
assert.equal(gapped.points.length, 0);
assert.equal(offset("2026-01", -3), "2025-10");
console.log(
  "Gold dashboard: common windows, ranking, lag direction, gaps and constant series verified.",
);
