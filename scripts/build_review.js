#!/usr/bin/env node
/* Builds the compact dataset behind the Year in Review page.

   Reads every data/weeks/<year>-W*.json up to the given last week, plus
   data/places.json for coordinates and data/regions/*.json for a coarse land
   mask, and writes review/<year>/data.json:

     types   tag names, indexed by the "t" string
     weeks   [{ id, label, n }], oldest first
     t       one character per entry: index into types
     at      per entry: [section index, change index] flattened, so the page can
             look the full text up in data/weeks/<id>.json when a dot is tapped
     place   per entry: index into places, or -1 for a global entry
     places  [label, lat, lon, entries that mention it at all]
     land    [lat, lon, ...] points on land, evenly spread over the sphere
     lanes   entries per week in World & Conflict that are tagged to each conflict

   Usage: node scripts/build_review.js 2026 52 */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));

const year = process.argv[2] || "2026";
const last = `${year}-W${process.argv[3] || "52"}`;
const table = read("data/places.json").places;
const index = read("data/index.json")
  .filter((w) => w.id.startsWith(year + "-") && w.id <= last)
  .sort((a, b) => (a.id < b.id ? -1 : 1));

const types = ["ISSUE", "CHANGE", "NEW", "NERF", "BUFF", "FIX", "HOTFIX", "EXPLOIT", "DEPRECATED"];
const LANES = {
  "Iran": ["IR"],
  "Ukraine": ["UA"],
  "Gaza and Lebanon": ["PS", "WB", "LB"],
  "Yemen": ["YE"],
};
const out = { year: +year, types, weeks: [], t: "", at: [], place: [], places: [], land: [], lanes: {} };
for (const k in LANES) out.lanes[k] = [];
const placeIdx = {};
const mentions = {};

for (const w of index) {
  const week = read(`data/weeks/${w.id}.json`);
  let n = 0;
  const lane = {};
  week.sections.forEach((s, si) => s.changes.forEach((c, ci) => {
    n++;
    out.t += Math.max(0, types.indexOf(c.type));
    out.at.push(si, ci);
    const places = c.places || [];
    places.forEach((p) => { mentions[p] = (mentions[p] || 0) + 1; });
    const p = places.find((k) => table[k] && typeof table[k].lat === "number");
    if (!p) out.place.push(-1);
    else {
      if (!(p in placeIdx)) { placeIdx[p] = out.places.length; out.places.push([table[p].label, table[p].lat, table[p].lon, p]); }
      out.place.push(placeIdx[p]);
    }
    if (s.category === "World & Conflict") {
      for (const k in LANES) if (places.some((q) => LANES[k].includes(q))) lane[k] = (lane[k] || 0) + 1;
    }
  }));
  out.weeks.push({ id: w.id, label: w.title.replace(/^Week of /, "").replace(/, \d{4}$/, ""), n });
  for (const k in LANES) out.lanes[k].push(lane[k] || 0);
}
out.places = out.places.map((p) => [p[0], p[1], p[2], mentions[p[3]]]);

// Land mask: a Fibonacci sphere, keeping the points inside any region outline.
const polys = [];
for (const f of fs.readdirSync(path.join(ROOT, "data/regions"))) {
  if (!f.endsWith(".json")) continue;
  for (const ft of read("data/regions/" + f).features || []) {
    const g = ft.geometry;
    if (!g) continue;
    for (const poly of g.type === "Polygon" ? [g.coordinates] : g.coordinates) {
      const ring = poly[0];
      if (!Array.isArray(ring) || ring.length < 3) continue;
      let a = 180, b = 90, c = -180, d = -90;
      for (const [x, y] of ring) { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y); }
      polys.push([a, b, c, d, ring]);
    }
  }
}
const inside = (x, y) => polys.some(([a, b, c, d, r]) => {
  if (x < a || x > c || y < b || y > d) return false;
  let hit = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    if ((r[i][1] > y) !== (r[j][1] > y) && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit;
  }
  return hit;
});
const N = 7000;
for (let i = 0; i < N; i++) {
  const lat = (Math.asin(1 - (2 * (i + 0.5)) / N) * 180) / Math.PI;
  const lon = ((i * 137.50776405) % 360) - 180;
  if (inside(lon, lat)) out.land.push(+lat.toFixed(1), +lon.toFixed(1));
}

const file = path.join(ROOT, "review", year, "data.json");
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, JSON.stringify(out) + "\n");
const top = out.places.slice().sort((a, b) => b[3] - a[3]).slice(0, 6).map((p) => `${p[0]} ${p[3]}`);
console.log(`${out.t.length} entries, ${out.weeks.length} weeks, ${out.places.length} places, ${out.land.length / 2} land points, ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
console.log("most mentioned:", top.join(", "));
console.log("lanes:", JSON.stringify(out.lanes));
