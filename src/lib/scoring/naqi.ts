/**
 * India NAQI (CPCB) — locked implementation table.
 *
 * Bands: Good 0-50, Satisfactory 51-100, Moderately polluted 101-200,
 * Poor 201-300, Very Poor 301-400, Severe 401-500.
 * Overall AQI = worst (maximum) sub-index; dominant pollutant is named.
 * Averaging periods are the caller's responsibility (24-h for PM10/PM2.5/
 * NO2/SO2/NH3/Pb, 8-h for CO/O3) — feed rolling means, never raw instants,
 * and label CAMS-model-derived values as estimates, not station readings.
 *
 * Breakpoints locked to the CPCB "About NAQI" table (see
 * research/colored_location.md Appendix C). Minor boundary variants exist
 * in other CPCB extracts (CO Poor 10 vs 10.1, Pb Satisfactory 0.5 vs 0.6);
 * this file is the single source of truth and is unit-tested.
 * Band hex values are PROVISIONAL pending visual verification against a
 * current CPCB bulletin (the About table has no color column).
 */

export type Pollutant = 'pm25' | 'pm10' | 'no2' | 'so2' | 'co' | 'o3' | 'nh3' | 'pb';

export interface Band {
  name: string;
  min: number;
  max: number;
  /** Provisional — verify against CPCB SAMEER bulletin before shipping. */
  color: string;
}

export const NAQI_BANDS: Band[] = [
  { name: 'Good', min: 0, max: 50, color: '#00e400' },
  { name: 'Satisfactory', min: 51, max: 100, color: '#a3d16a' },
  { name: 'Moderately polluted', min: 101, max: 200, color: '#ffff00' },
  { name: 'Poor', min: 201, max: 300, color: '#ffa500' },
  { name: 'Very Poor', min: 301, max: 400, color: '#ff0000' },
  { name: 'Severe', min: 401, max: 500, color: '#800000' },
];

/** Concentration breakpoints (upper bounds of segments 1..6) per pollutant. */
const BREAKPOINTS: Record<Pollutant, number[]> = {
  pm25: [30, 60, 90, 120, 250, Infinity],
  pm10: [50, 100, 250, 350, 430, Infinity],
  no2: [40, 80, 180, 280, 400, Infinity],
  so2: [40, 80, 380, 800, 1600, Infinity],
  co: [1.0, 2.0, 10, 17, 34, Infinity], // mg/m3, 8-h
  o3: [50, 100, 168, 208, 748, Infinity], // ug/m3, 8-h
  nh3: [200, 400, 800, 1200, 1800, Infinity],
  pb: [0.5, 1.0, 2.0, 3.0, 3.5, Infinity],
};

/** Sub-index breakpoints aligned with BREAKPOINTS segments. */
const SUB_INDEX_EDGES = [0, 50, 100, 200, 300, 400, 500];

export function bandForAqi(aqi: number): Band {
  const clamped = Math.max(0, Math.min(500, aqi));
  return NAQI_BANDS.find((b) => clamped >= b.min && clamped <= b.max) ?? NAQI_BANDS[NAQI_BANDS.length - 1];
}

/**
 * Piecewise-linear sub-index for one pollutant concentration.
 * Above the last finite breakpoint, extrapolates the final segment slope
 * and caps at 500.
 */
export function subIndex(pollutant: Pollutant, concentration: number): number {
  if (!Number.isFinite(concentration) || concentration < 0) {
    throw new Error(`Invalid concentration for ${pollutant}: ${concentration}`);
  }
  const bp = BREAKPOINTS[pollutant];
  let lo = 0;
  for (let i = 0; i < bp.length; i++) {
    const hi = bp[i];
    if (concentration <= hi) {
      const iLo = SUB_INDEX_EDGES[i];
      const iHi = SUB_INDEX_EDGES[i + 1];
      if (hi === Infinity) {
        // Above-scale segment (e.g. PM2.5 > 250): extrapolate previous
        // segment slope from this segment's floor, capped at 500.
        const cFloor = bp[i - 1];
        const prevConcLo = i >= 2 ? bp[i - 2] : 0;
        const prevSpan = SUB_INDEX_EDGES[i] - SUB_INDEX_EDGES[i - 1];
        return Math.min(500, iLo + (concentration - cFloor) * (prevSpan / (cFloor - prevConcLo)));
      }
      // Segment lower concentration bound is previous breakpoint (0 for i=0).
      const cLo = i === 0 ? 0 : bp[i - 1];
      const v = iLo + ((concentration - cLo) / (hi - cLo)) * (iHi - iLo);
      return Math.min(500, v);
    }
    lo = hi;
  }
  void lo;
  return 500;
}

export interface NaqiResult {
  aqi: number;
  band: Band;
  dominant: Pollutant;
  subIndices: Partial<Record<Pollutant, number>>;
}

/**
 * Combine pollutant concentrations (already averaged to CPCB periods)
 * into NAQI. Returns null when no usable readings are present — callers
 * must render "unavailable", never a default color.
 */
export function computeNaqi(readings: Partial<Record<Pollutant, number>>): NaqiResult | null {
  const entries = Object.entries(readings).filter(
    (e): e is [Pollutant, number] => typeof e[1] === 'number' && Number.isFinite(e[1] as number),
  );
  if (entries.length === 0) return null;
  const subIndices: Partial<Record<Pollutant, number>> = {};
  let worst = -1;
  let dominant: Pollutant = entries[0][0];
  for (const [p, c] of entries) {
    const v = subIndex(p, c);
    subIndices[p] = Math.round(v);
    if (v > worst) {
      worst = v;
      dominant = p;
    }
  }
  const aqi = Math.round(worst);
  return { aqi, band: bandForAqi(aqi), dominant, subIndices };
}
