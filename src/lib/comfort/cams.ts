/**
 * Open-Meteo CAMS comfort adapter (pure transforms; fetching lives in the hook).
 *
 * Honesty contract (research §3 / Resolver R3):
 * - CAMS Global for Prayagraj = 0.4deg (~45km) MODEL grid, 3-hourly steps,
 *   12-hourly runs, hourly output interpolated. Never a station reading.
 * - India NAQI is recomputed from concentrations; us_aqi/european_aqi from
 *   the API are deliberately NOT read here.
 * - Freshness thresholds are PROPOSALS anchored to the 12h model cadence.
 */
import { computeNaqi, type NaqiResult } from '../scoring/naqi';

export interface CamsPoint {
  latitude: number;
  longitude: number;
  current?: { time?: string; pm2_5?: number | null; pm10?: number | null };
  hourly?: { time?: string[]; pm2_5?: (number | null)[]; pm10?: (number | null)[] };
}

export interface CamsEstimate {
  /** Grid-cell centre the values actually describe (may be km from the pin). */
  gridLat: number;
  gridLon: number;
  pm25: number | null;
  pm10: number | null;
  basis: 'trailing-24h-mean' | 'current-instant' | 'unavailable';
  validTime: string | null;
}

export function buildCamsUrl(coords: [number, number][]): string {
  const lat = coords.map((c) => c[1].toFixed(4)).join(',');
  const lon = coords.map((c) => c[0].toFixed(4)).join(',');
  const p = new URLSearchParams({
    latitude: lat, longitude: lon, domains: 'cams_global',
    current: 'pm2_5,pm10', hourly: 'pm2_5,pm10',
    timezone: 'Asia/Kolkata', past_days: '1', forecast_days: '1',
  });
  return `https://air-quality-api.open-meteo.com/v1/air-quality?${p.toString()}`;
}

function trailingMean(values: (number | null)[] | undefined, uptoIdx: number): number | null {
  if (!values) return null;
  const window = values.slice(Math.max(0, uptoIdx - 23), uptoIdx + 1).filter((v) => typeof v === 'number');
  if (window.length < 12) return null;
  return window.reduce((a, b) => a + (b as number), 0) / window.length;
}

export function estimateFromPoint(point: CamsPoint): CamsEstimate {
  const times = point.hourly?.time ?? [];
  const currentTime = point.current?.time ?? times[times.length - 1] ?? null;
  let idx = times.length - 1;
  if (currentTime) {
    const found = times.lastIndexOf(currentTime);
    if (found >= 0) idx = found;
  }
  const pm25Mean = trailingMean(point.hourly?.pm2_5, idx);
  const pm10Mean = trailingMean(point.hourly?.pm10, idx);
  if (pm25Mean !== null || pm10Mean !== null) {
    return {
      gridLat: point.latitude, gridLon: point.longitude,
      pm25: pm25Mean, pm10: pm10Mean,
      basis: 'trailing-24h-mean', validTime: currentTime,
    };
  }
  const cur25 = point.current?.pm2_5 ?? null;
  const cur10 = point.current?.pm10 ?? null;
  return {
    gridLat: point.latitude, gridLon: point.longitude,
    pm25: cur25, pm10: cur10,
    basis: cur25 === null && cur10 === null ? 'unavailable' : 'current-instant',
    validTime: currentTime,
  };
}

/** Normalize single- or multi-location API payloads, preserving request order. */
export function parseCamsPayload(payload: unknown): CamsEstimate[] {
  const arr = Array.isArray(payload) ? payload : [payload];
  return arr.map((p) => estimateFromPoint(p as CamsPoint));
}

export interface ComfortResult {
  estimate: CamsEstimate;
  naqi: NaqiResult | null;
  freshness: 'fresh' | 'stale' | 'hidden';
  fetchedAt: number;
}

/** PROPOSAL thresholds anchored to CAMS 12h cadence: fresh <18h, stale 18-36h, hidden after. */
export function classifyFreshness(fetchedAtMs: number, nowMs: number): 'fresh' | 'stale' | 'hidden' {
  const ageH = (nowMs - fetchedAtMs) / 3_600_000;
  if (!Number.isFinite(ageH) || ageH < 0) return 'hidden';
  if (ageH < 18) return 'fresh';
  if (ageH <= 36) return 'stale';
  return 'hidden';
}

export function comfortFromEstimate(estimate: CamsEstimate, fetchedAt: number, nowMs: number): ComfortResult {
  const readings: Parameters<typeof computeNaqi>[0] = {};
  if (estimate.pm25 !== null) readings.pm25 = estimate.pm25;
  if (estimate.pm10 !== null) readings.pm10 = estimate.pm10;
  return {
    estimate,
    naqi: computeNaqi(readings),
    freshness: estimate.basis === 'unavailable' ? 'hidden' : classifyFreshness(fetchedAt, nowMs),
    fetchedAt,
  };
}
