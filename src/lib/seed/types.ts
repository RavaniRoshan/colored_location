/**
 * Seed-data schema — the contract between the offline pipeline
 * (scripts/build-seed.mjs) and the app. Unknowns are explicit nulls:
 * absent opening_hours/lit/price must render as "unknown", never as a
 * confident negative.
 */

export type PriceBand = '₹' | '₹₹' | '₹₹₹' | null;

export interface ZoneProperties {
  /** Stable id: `${osmType}/${osmId}` from the snapshot, or `seed/<slug>` when hand-curated. */
  id: string;
  name: string;
  /** Normalized category, e.g. cafe | restaurant | library | hotel | bank | fuel. */
  category: string;
  osmType?: 'node' | 'way' | 'relation';
  osmId?: number;
  /** Raw OSM opening_hours when present; null = unknown (NOT closed). */
  openingHours: string | null;
  /** Raw OSM lit tag when present; null = unknown (NOT unlit). */
  lit: string | null;
  /** Hand-curated price band; null = unknown. Expires per research §3. */
  priceBand: PriceBand;
  /** ISO timestamp this feature's curated/seed facts were verified. */
  verifiedAt: string;
}

export interface ZoneFeature {
  type: 'Feature';
  geometry: { type: 'Point'; coordinates: [number, number] };
  properties: ZoneProperties;
}

export interface SeedMeta {
  generatedAt: string;
  source: string;
  sourceTimestamp: string | null;
  bbox: [number, number, number, number]; // south, west, north, east
  featureCount: number;
  countsByCategory: Record<string, number>;
  licence: string;
  attribution: string;
  notes: string[];
}
