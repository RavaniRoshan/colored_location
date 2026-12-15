/**
 * Signal aggregation for colored_location layers.
 *
 * Design rules (research §4 — proposals to validate, not sourced truths):
 * - Sub-scores are 0-100, oriented so higher always means the layer's
 *   "more" pole (documented per layer; UI labels both ends).
 * - Missing signals are excluded and weights renormalized over present
 *   signals only; `coverage` exposes how much weight was actually present.
 *   A layer with zero present signals returns null => render neutral/hidden.
 * - `confidence` is coverage discounted by signal freshness (caller passes
 *   ageHours per signal; decay is a proposal until validated per layer).
 * - Public map color uses discrete named buckets; the continuous score
 *   and dominant (lowest) signal travel in the detail card.
 */

export interface Signal {
  key: string;
  label: string;
  /** 0-100, or null when unknown. Never 0-as-missing. */
  value: number | null;
  /** Relative weight within its layer. Must be > 0. */
  weight: number;
  /** Age of the reading in hours; omit when timeless (static seed). */
  ageHours?: number;
}

export interface LayerScore {
  /** Weighted score 0-100, rounded. */
  score: number;
  /** Fraction of total layer weight present (0-1). */
  coverage: number;
  /** Weakest present signal — the "why this color" headline in the card. */
  dominantLow: Signal;
  present: Signal[];
  missing: Signal[];
  /** coverage discounted by freshness decay (0-1). */
  confidence: number;
}

const DECAY_HALF_LIFE_HOURS = 24; // PROPOSAL — validate per layer/signal.

export function freshnessFactor(ageHours?: number): number {
  if (ageHours === undefined || !Number.isFinite(ageHours) || ageHours <= 0) return 1;
  return Math.pow(0.5, ageHours / DECAY_HALF_LIFE_HOURS);
}

export function aggregateLayer(signals: Signal[]): LayerScore | null {
  const present = signals.filter((s) => s.value !== null);
  const missing = signals.filter((s) => s.value === null);
  if (present.length === 0) return null;

  const totalWeight = signals.reduce((sum, s) => sum + s.weight, 0);
  const presentWeight = present.reduce((sum, s) => sum + s.weight, 0);
  if (presentWeight <= 0 || totalWeight <= 0) return null;

  const weighted =
    present.reduce((sum, s) => sum + (s.value as number) * s.weight, 0) / presentWeight;
  const coverage = presentWeight / totalWeight;

  const freshness =
    present.reduce((sum, s) => sum + s.weight * freshnessFactor(s.ageHours), 0) / presentWeight;

  const dominantLow = present.reduce((a, b) =>
    (a.value as number) <= (b.value as number) ? a : b,
  );

  return {
    score: Math.round(Math.max(0, Math.min(100, weighted))),
    coverage,
    dominantLow,
    present,
    missing,
    confidence: coverage * freshness,
  };
}

export interface Bucket {
  name: string;
  min: number;
  max: number;
}

/**
 * Generic intensity buckets for layer colors. Names describe intensity
 * only — never safety verdicts. Per-layer palettes (sequential monotonic
 * luminance, light/dark variants) are candidates pending over-tile testing.
 */
export const INTENSITY_BUCKETS: Bucket[] = [
  { name: 'Very low', min: 0, max: 20 },
  { name: 'Low', min: 21, max: 40 },
  { name: 'Moderate', min: 41, max: 60 },
  { name: 'High', min: 61, max: 80 },
  { name: 'Very high', min: 81, max: 100 },
];

export function bucketForScore(score: number): Bucket {
  const clamped = Math.max(0, Math.min(100, score));
  return INTENSITY_BUCKETS.find((b) => clamped >= b.min && clamped <= b.max) ?? INTENSITY_BUCKETS[4];
}
