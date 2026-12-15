#!/usr/bin/env node
/**
 * Build public/seed.geojson from an OSM snapshot (Overpass JSON).
 *
 * Input:  --input <path>   Overpass elements JSON (default data/osm-snapshot.json)
 *                          or a GeoJSON FeatureCollection with OSM-shaped properties.
 * Output: public/seed.geojson + public/seed.meta.json (provenance, counts, ODbL).
 *
 * Rules: named POIs only, allowlisted categories, inside bbox, point geometry
 * (way centers accepted from Overpass `out center;`). Unknowns stay null —
 * never inferred closed/unlit/unpriced. Runtime app code never calls Overpass.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';

export const BBOX = [25.3, 81.7, 25.6, 82.0]; // south, west, north, east (Prayagraj audit bbox)
const CATEGORY_RULES = [
  [/^(cafe)$/, 'cafe'],
  [/^(restaurant|fast_food)$/, 'restaurant'],
  [/^(library)$/, 'library'],
  [/^(hotel|hostel|guest_house)$/, 'hotel'],
  [/^(bank|atm)$/, 'bank'],
  [/^(fuel)$/, 'fuel'],
  [/^(hospital|clinic|doctors)$/, 'hospital'],
];

function categoryFor(tags) {
  const amenity = tags.amenity ?? '';
  const tourism = tags.tourism ?? '';
  for (const [re, cat] of CATEGORY_RULES) {
    if (re.test(amenity) || re.test(tourism)) return cat;
  }
  return null;
}

function elementsOf(raw) {
  if (raw.type === 'FeatureCollection') {
    return raw.features.map((f) => ({
      type: 'node',
      lat: f.geometry?.coordinates?.[1],
      lon: f.geometry?.coordinates?.[0],
      tags: f.properties ?? {},
    }));
  }
  return raw.elements ?? [];
}

function loadCuratedBands() {
  try {
    if (!existsSync('data/curated-price-bands.json')) return [];
    return JSON.parse(readFileSync('data/curated-price-bands.json', 'utf8')).rules ?? [];
  } catch { return []; }
}

export function buildSeed(raw, { sourceLabel, curatedBands = loadCuratedBands() }) {
  const [south, west, north, east] = BBOX;
  const seen = new Set();
  const features = [];
  const countsByCategory = {};
  let skippedUnnamed = 0, skippedCategory = 0, skippedBbox = 0, skippedGeometry = 0;

  for (const el of elementsOf(raw)) {
    const tags = el.tags ?? {};
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (typeof lat !== 'number' || typeof lon !== 'number') { skippedGeometry++; continue; }
    if (lat < south || lat > north || lon < west || lon > east) { skippedBbox++; continue; }
    if (!tags.name) { skippedUnnamed++; continue; }
    const category = categoryFor(tags);
    if (!category) { skippedCategory++; continue; }
    const id = `${el.type}/${el.id ?? `${lat},${lon}`}`;
    if (seen.has(id)) continue;
    seen.add(id);
    countsByCategory[category] = (countsByCategory[category] ?? 0) + 1;
    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [Number(lon.toFixed(6)), Number(lat.toFixed(6))] },
      properties: {
        id,
        name: tags.name,
        category,
        osmType: el.type,
        osmId: el.id ?? null,
        openingHours: tags.opening_hours ?? null,
        lit: tags.lit ?? null,
        priceBand: curatedBands.find((r) => tags.name?.includes(r.nameIncludes))?.priceBand ?? null, // hand-curated only; never scraped/inferred
        verifiedAt: (raw.osm3s?.timestamp_osm_base ?? new Date().toISOString()).slice(0, 10),
      },
    });
  }
  // User-facing order: food/study first (primary jobs), then services; name A-Z inside.
  const CATEGORY_ORDER = { restaurant: 0, cafe: 1, library: 2, hotel: 3, landmark: 4, bank: 5, fuel: 6, hospital: 7 };
  features.sort((a, b) =>
    ((CATEGORY_ORDER[a.properties.category] ?? 9) - (CATEGORY_ORDER[b.properties.category] ?? 9))
    || a.properties.name.localeCompare(b.properties.name));

  const meta = {
    generatedAt: new Date().toISOString(),
    source: sourceLabel,
    sourceTimestamp: raw.osm3s?.timestamp_osm_base ?? null,
    bbox: BBOX,
    featureCount: features.length,
    countsByCategory,
    licence: 'ODbL 1.0 (OpenStreetMap contributors); snapshot, not live data',
    attribution: '© OpenStreetMap contributors',
    notes: [
      `skipped: unnamed=${skippedUnnamed} category=${skippedCategory} bbox=${skippedBbox} geometry=${skippedGeometry}`,
      'openingHours/lit null means unknown, never closed/unlit',
      'priceBand is hand-curated only; null = unknown',
    ],
  };
  return { geojson: { type: 'FeatureCollection', features }, meta };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const argIdx = process.argv.indexOf('--input');
  const input = argIdx > -1 ? process.argv[argIdx + 1] : 'data/osm-snapshot.json';
  const raw = JSON.parse(readFileSync(input, 'utf8'));
  const { geojson, meta } = buildSeed(raw, { sourceLabel: `OSM snapshot ${input}` });
  mkdirSync('public', { recursive: true });
  writeFileSync('public/seed.geojson', JSON.stringify(geojson, null, 1) + '\n');
  writeFileSync('public/seed.meta.json', JSON.stringify(meta, null, 1) + '\n');
  console.log(`seed: ${meta.featureCount} features`, meta.countsByCategory);
  console.log(meta.notes[0]);
  void dirname;
}
