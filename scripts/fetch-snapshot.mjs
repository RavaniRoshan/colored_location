#!/usr/bin/env node
/**
 * One-shot OSM snapshot fetch via Overpass (build-time only, never runtime).
 * Sequential single requests, descriptive UA/Referer, `[out center;]` so ways
 * get point fallbacks. Writes data/osm-snapshot.json (Overpass-shaped).
 * Public instances discourage app use — this is a one-off snapshot at build
 * time, superseded in production by filtering a Geofabrik extract offline.
 */
import { writeFileSync, mkdirSync } from 'node:fs';

const BBOX = '(25.34,81.72,25.56,81.97)'; // tighter than audit bbox: faster, fairer
// Bbox BEFORE tag filters — proven syntax from the Appendix E audit queries.
const QUERIES = [
  '(node' + BBOX + '["amenity"="cafe"]["name"];way' + BBOX + '["amenity"="cafe"]["name"];)',
  '(node' + BBOX + '["amenity"~"^(restaurant|fast_food)$"]["name"];way' + BBOX + '["amenity"~"^(restaurant|fast_food)$"]["name"];)',
  '(node' + BBOX + '["amenity"="library"]["name"];way' + BBOX + '["amenity"="library"]["name"];)',
  '(node' + BBOX + '["tourism"~"^(hotel|hostel|guest_house)$"]["name"];way' + BBOX + '["tourism"~"^(hotel|hostel|guest_house)$"]["name"];)',
  '(node' + BBOX + '["amenity"~"^(bank|atm|fuel)$"]["name"];way' + BBOX + '["amenity"~"^(bank|atm|fuel)$"]["name"];)',
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const elements = [];
let baseTs = null;

const ENDPOINTS = ['https://z.overpass-api.de/api/interpreter', 'https://lz4.overpass-api.de/api/interpreter'];

async function fetchQuery(data) {
  let lastErr = null;
  // Exponential backoff rounds across instances (server advises this on 502).
  for (let round = 0; round < 4; round++) {
    for (const url of ENDPOINTS) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent': 'colored_location-seed-snapshot/0.1 (OpenCode Week-0; one-off build-time fetch)',
            'Referer': 'https://events.geekhaven.in/',
          },
          body: new URLSearchParams({ data }),
        });
        if (res.ok) return await res.json();
        lastErr = new Error(`HTTP ${res.status} from ${url}`);
      } catch (e) { lastErr = e; }
      await sleep(5000);
    }
    const backoff = 15000 * 2 ** round;
    console.log(`  retry round ${round + 1} after ${backoff / 1000}s backoff (${lastErr?.message})`);
    await sleep(backoff);
  }
  throw lastErr ?? new Error('all Overpass endpoints failed');
}

for (const [i, q] of QUERIES.entries()) {
  const data = `[out:json][timeout:90];${q};out center tags;`;
  const json = await fetchQuery(data).catch((e) => {
    throw new Error(`Overpass query ${i} failed: ${e.message} — retry later or use the committed sample`);
  });
  baseTs = json.osm3s?.timestamp_osm_base ?? baseTs;
  elements.push(...(json.elements ?? []));
  console.log(`query ${i}: +${json.elements?.length ?? 0} elements`);
  await sleep(3000); // fair use: never parallel against public Overpass
}

mkdirSync('data', { recursive: true });
writeFileSync('data/osm-snapshot.json', JSON.stringify({
  version: 0.6,
  generator: 'colored_location fetch-snapshot.mjs',
  osm3s: { timestamp_osm_base: baseTs, copyright: 'The data included in this document is from www.openstreetmap.org. The data is made available under ODbL.' },
  elements,
}, null, 1) + '\n');
console.log(`wrote data/osm-snapshot.json: ${elements.length} elements @ ${baseTs}`);
