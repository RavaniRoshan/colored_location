#!/usr/bin/env node
/** Validate public/seed.geojson against public/seed.meta.json. Exits 1 on failure. */
import { readFileSync } from 'node:fs';

const fail = (msg) => { console.error(`FAIL: ${msg}`); process.exit(1); };

let geojson, meta;
try { geojson = JSON.parse(readFileSync('public/seed.geojson', 'utf8')); }
catch (e) { fail(`cannot read/parse public/seed.geojson (${e.message}) — run: npm run seed`); }
try { meta = JSON.parse(readFileSync('public/seed.meta.json', 'utf8')); }
catch (e) { fail(`cannot read/parse public/seed.meta.json (${e.message})`); }

if (geojson.type !== 'FeatureCollection') fail('seed.geojson is not a FeatureCollection');
const features = geojson.features ?? [];
if (features.length === 0) fail('seed.geojson has zero features');
if (meta.featureCount !== features.length) fail(`meta.featureCount ${meta.featureCount} != features ${features.length}`);

const [south, west, north, east] = meta.bbox;
const byCat = {};
const ids = new Set();
for (const f of features) {
  const p = f.properties ?? {};
  if (!p.id || !p.name || !p.category) fail(`feature missing id/name/category: ${JSON.stringify(p).slice(0, 120)}`);
  if (ids.has(p.id)) fail(`duplicate id ${p.id}`);
  ids.add(p.id);
  if (!('openingHours' in p) || !('lit' in p) || !('priceBand' in p)) fail(`${p.id}: unknowns must be explicit nulls`);
  const [lon, lat] = f.geometry?.coordinates ?? [];
  if (!(lat >= south && lat <= north && lon >= west && lon <= east)) fail(`${p.id}: coords outside bbox (${lat},${lon})`);
  byCat[p.category] = (byCat[p.category] ?? 0) + 1;
}
for (const [cat, n] of Object.entries(byCat)) {
  if (meta.countsByCategory?.[cat] !== n) fail(`meta count mismatch for ${cat}: meta=${meta.countsByCategory?.[cat]} actual=${n}`);
}
console.log(`PASS: ${features.length} features in bbox ${meta.bbox.join(',')}`);
console.log('by category:', byCat);
console.log(`source: ${meta.source} @ ${meta.sourceTimestamp ?? 'sample/no timestamp'}`);
