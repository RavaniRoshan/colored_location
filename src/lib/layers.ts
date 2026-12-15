/**
 * Per-layer visual encoding (research §4 — candidates pending user testing).
 * Sequential monotonic-luminance ramps with DIFFERENT luminance variants for
 * light vs dark basemaps; NAQI bands for Comfort; categorical Okabe-Ito-ish
 * states for Open-Now. Unknown is always neutral grey + a text label —
 * color is never the only channel (list/card carry the same words).
 */
import { typicalCrowd, typicalVibe } from './crowd';
import { openState, openStateLabel, type OpenState } from './openingHours';
import type { ComfortResult } from './comfort/cams';
import type { ZoneFeature } from './seed/types';
import type { LayerId } from './urlState';
import { bucketForScore } from './scoring/score';

export const LAYER_LABELS: Record<LayerId, string> = {
  vibe: '🌿 Vibe',
  crowd: '👥 Crowd (typical)',
  comfort: '🍃 Comfort (modelled air)',
  pocket: '₹ Pocket',
  'open-now': '🕒 Open now',
};

const INTENSITY_LIGHT = ['#dbeafe', '#93c5fd', '#3b82f6', '#1d4ed8', '#172554'];
const INTENSITY_DARK = ['#172554', '#2563eb', '#60a5fa', '#bfdbfe', '#eff6ff'];
export const UNKNOWN_COLOR = '#9ca3af';

export interface ZoneVisual {
  color: string;
  /** Text twin of the color — shown in list + card + legend. */
  label: string;
  state: 'known' | 'unknown' | 'stale';
  /** Explain-my-color lines for the detail card. */
  why: string[];
}

function intensityColor(score: number, theme: 'light' | 'dark'): string {
  const bucket = bucketForScore(score);
  const idx = ['Very low', 'Low', 'Moderate', 'High', 'Very high'].indexOf(bucket.name);
  return (theme === 'dark' ? INTENSITY_DARK : INTENSITY_LIGHT)[Math.max(0, idx)];
}

const OPEN_COLORS: Record<OpenState, string> = {
  open: '#009e73',
  'closing-soon': '#e69f00',
  closed: '#c75100',
  unknown: UNKNOWN_COLOR,
};

export function zoneVisual(
  zone: ZoneFeature,
  layer: LayerId,
  comfort: ComfortResult | null,
  theme: 'light' | 'dark',
  now: Date,
): ZoneVisual {
  const p = zone.properties;
  switch (layer) {
    case 'crowd': {
      const c = typicalCrowd(p.category, now);
      return {
        color: intensityColor(c.busyScore, theme),
        label: `${c.label} · typical, not live`,
        state: 'known',
        why: [`Typical ${c.dayPart} pattern for ${p.category} places (seed heuristic).`, 'Not live crowd data — no live crowd API exists for this MVP.'],
      };
    }
    case 'vibe': {
      const v = typicalVibe(p.category, now, p.lit);
      return {
        color: intensityColor(v.liveliness, theme),
        label: v.label,
        state: 'known',
        why: [`Seed heuristic from category${p.lit ? ` + lighting (${p.lit})` : ''} + typical busy-ness.`, 'NoiseCapture has only 13 stale sessions in Prayagraj (2018-2022) — not used as live data.'],
      };
    }
    case 'comfort': {
      if (!comfort || comfort.freshness === 'hidden' || !comfort.naqi) {
        return {
          color: UNKNOWN_COLOR,
          label: 'Air estimate unavailable',
          state: 'unknown',
          why: ['No recent CAMS model run (or fetch failed). Hidden rather than guessed.'],
        };
      }
      const stale = comfort.freshness === 'stale';
      const e = comfort.estimate;
      const means: string[] = [];
      if (e.pm25 !== null) means.push(`PM2.5 ${e.pm25.toFixed(0)} µg/m³`);
      if (e.pm10 !== null) means.push(`PM10 ${e.pm10.toFixed(0)} µg/m³`);
      return {
        color: stale ? UNKNOWN_COLOR : comfort.naqi.band.color,
        label: stale
          ? `Last modelled estimate: ${comfort.naqi.band.name} (stale)`
          : `India-style band: ${comfort.naqi.band.name} (modelled)`,
        state: stale ? 'stale' : 'known',
        why: [
          `Modelled air estimate near this pin (CAMS ~45 km grid centre ${e.gridLat.toFixed(2)}, ${e.gridLon.toFixed(2)}) — not a CPCB station reading.`,
          means.length ? `${means.join(' · ')}, ${e.basis === 'trailing-24h-mean' ? 'trailing 24-h mean' : 'current instant'} · dominant: ${comfort.naqi.dominant}` : 'No pollutant means available.',
          `Valid ${e.validTime ?? '—'} IST · fetched ${new Date(comfort.fetchedAt).toLocaleString('en-IN')}${stale ? ' · STALE — shown grey' : ''}`,
          'Provisional validation pending against Prayagraj CPCB stations (Jhunsi, MNNIT, Nagar Nigam).',
        ],
      };
    }
    case 'pocket': {
      if (!p.priceBand) {
        return {
          color: UNKNOWN_COLOR,
          label: 'Price unknown',
          state: 'unknown',
          why: ['No curated price band for this place. OSM carries ~10 price-tagged elements in the whole bbox — price is hand-curated only.'],
        };
      }
      const score = p.priceBand === '₹' ? 20 : p.priceBand === '₹₹' ? 55 : 85;
      return {
        color: intensityColor(score, theme),
        label: `Price band ${p.priceBand}`,
        state: 'known',
        why: [`Curated price band, verified ${p.verifiedAt}. Bands expire — stale bands must not be trusted.`],
      };
    }
    case 'open-now': {
      const state = openState(p.openingHours, now);
      return {
        color: OPEN_COLORS[state],
        label: openStateLabel(state),
        state: state === 'unknown' ? 'unknown' : 'known',
        why: [
          p.openingHours ? `Seed hours: ${p.openingHours}` : 'No opening_hours in seed data.',
          'Unknown never means closed.',
        ],
      };
    }
  }
}

export interface LegendEntry { color: string; label: string }

export function layerLegend(layer: LayerId, theme: 'light' | 'dark'): LegendEntry[] {
  switch (layer) {
    case 'crowd':
    case 'vibe':
      return ['Very low', 'Low', 'Moderate', 'High', 'Very high'].map((label, i) => ({
        color: (theme === 'dark' ? INTENSITY_DARK : INTENSITY_LIGHT)[i], label,
      }));
    case 'comfort':
      return [
        { color: '#00e400', label: 'Good (modelled)' },
        { color: '#a3d16a', label: 'Satisfactory' },
        { color: '#ffff00', label: 'Moderately polluted' },
        { color: '#ffa500', label: 'Poor' },
        { color: '#ff0000', label: 'Very Poor' },
        { color: '#800000', label: 'Severe' },
        { color: UNKNOWN_COLOR, label: 'Stale / unavailable' },
      ];
    case 'pocket':
      return [
        { color: intensityColor(20, theme), label: '₹ budget' },
        { color: intensityColor(55, theme), label: '₹₹ moderate' },
        { color: intensityColor(85, theme), label: '₹₹₹ pricey' },
        { color: UNKNOWN_COLOR, label: 'Unknown' },
      ];
    case 'open-now':
      return [
        { color: OPEN_COLORS.open, label: 'Open now' },
        { color: OPEN_COLORS['closing-soon'], label: 'Closing soon' },
        { color: OPEN_COLORS.closed, label: 'Closed now' },
        { color: UNKNOWN_COLOR, label: 'Hours unknown' },
      ];
  }
}
