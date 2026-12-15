/**
 * Intent presets (research PM2): answer in intentions, not filters.
 * Pure ranking over already-computed visuals — no new data sources.
 */
import { typicalCrowd, typicalVibe } from './crowd';
import { openState } from './openingHours';
import type { ComfortResult } from './comfort/cams';
import type { ZoneFeature } from './seed/types';

export const INTENT_IDS = ['quiet-work', 'calm-evening', 'budget-eats'] as const;
export type IntentId = (typeof INTENT_IDS)[number];

export const INTENT_LABELS: Record<IntentId, string> = {
  'quiet-work': '📚 Quiet to work',
  'calm-evening': '🌿 Calm evening',
  'budget-eats': '🍽 Budget eats',
};

export interface IntentHit { zoneId: string; reason: string }

export function rankByIntent(
  intent: IntentId,
  zones: ZoneFeature[],
  now: Date,
  comfortById: Map<string, ComfortResult>,
): IntentHit[] {
  const hits: { id: string; sort: number; reason: string }[] = [];

  for (const z of zones) {
    const p = z.properties;
    const state = openState(p.openingHours, now);
    if (intent === 'quiet-work') {
      if (!['library', 'cafe'].includes(p.category)) continue;
      if (state === 'closed') continue;
      const busy = typicalCrowd(p.category, now).busyScore;
      hits.push({ id: p.id, sort: busy, reason: `Typically ${busy < 40 ? 'quiet' : 'moderate'} for ${p.category} now (typical, not live)` });
    } else if (intent === 'calm-evening') {
      if (state === 'closed') continue;
      const vibe = typicalVibe(p.category, now, p.lit).liveliness;
      const comfort = comfortById.get(p.id);
      const naqiPenalty = comfort?.naqi ? comfort.naqi.aqi : 50;
      hits.push({ id: p.id, sort: vibe + naqiPenalty / 10, reason: `Calm seed vibe · air band ${comfort?.naqi?.band.name ?? 'unknown'}` });
    } else {
      if (!['restaurant', 'cafe'].includes(p.category)) continue;
      if (state === 'closed') continue;
      const bandRank = p.priceBand === '₹' ? 0 : p.priceBand === '₹₹' ? 1 : p.priceBand === '₹₹₹' ? 2 : 3;
      hits.push({ id: p.id, sort: bandRank, reason: p.priceBand ? `Curated band ${p.priceBand}` : 'Price unknown — no tint invented' });
    }
  }

  hits.sort((a, b) => a.sort - b.sort);
  return hits.map(({ id, reason }) => ({ zoneId: id, reason }));
}
