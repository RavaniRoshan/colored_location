import { describe, expect, it } from 'vitest';
import { dayPart, istHour, typicalCrowd } from './crowd';
import { openState } from './openingHours';
import { buildCamsUrl, classifyFreshness, estimateFromPoint, parseCamsPayload } from './comfort/cams';
import { parseReports, pruneReports, reportStatus } from './reports';
import { buildUrlSearch, parseUrlState } from './urlState';
import { rankByIntent } from './intents';
import type { ZoneFeature } from './seed/types';

const zone = (id: string, category: string, extra: Partial<ZoneFeature['properties']> = {}): ZoneFeature => ({
  type: 'Feature',
  geometry: { type: 'Point', coordinates: [81.83, 25.44] },
  properties: {
    id, name: id, category, openingHours: null, lit: null, priceBand: null, verifiedAt: '2026-12-15', ...extra,
  },
});

describe('crowd heuristic (typical, not live)', () => {
  it('IST hour + day parts', () => {
    expect(istHour(new Date('2026-12-15T04:00:00Z'))).toBe(9); // 09:30 IST -> 9
    expect(dayPart(2)).toBe('night');
    expect(dayPart(10)).toBe('morning');
    expect(dayPart(13)).toBe('midday');
    expect(dayPart(19)).toBe('evening');
  });

  it('restaurant lunch peak > morning; library quiet at night', () => {
    const lunch = typicalCrowd('restaurant', new Date('2026-12-15T07:30:00Z')); // 13:00 IST
    const morning = typicalCrowd('restaurant', new Date('2026-12-14T03:30:00Z')); // 09:00 IST
    expect(lunch.busyScore).toBeGreaterThan(morning.busyScore);
    expect(lunch.basis).toBe('typical-not-live');
    expect(typicalCrowd('library', new Date('2026-12-15T20:00:00Z')).busyScore).toBe(0); // 01:30 IST
  });
});

describe('opening_hours parser (Asia/Kolkata)', () => {
  const mon10am = new Date('2026-12-14T04:30:00Z'); // Mon 10:00 IST (2026-12-14 is Monday)
  const mon2330 = new Date('2026-12-14T18:00:00Z'); // Mon 23:30 IST

  it('supports day ranges and 24/7', () => {
    expect(openState('Mo-Su 08:00-22:00', mon10am)).toBe('open');
    expect(openState('Mo-Su 08:00-22:00', mon2330)).toBe('closed');
    expect(openState('24/7', mon2330)).toBe('open');
  });

  it('closing-soon within 60 min', () => {
    expect(openState('Mo-Su 08:00-11:00', mon10am)).toBe('closing-soon');
  });

  it('unknown is never closed', () => {
    expect(openState(null, mon10am)).toBe('unknown');
    expect(openState('PH 10:00-12:00', mon10am)).toBe('unknown'); // unsupported -> unknown
    expect(openState('Tu 08:00-22:00', mon10am)).toBe('unknown'); // not today, no data today
  });

  it('overnight ranges spill past midnight', () => {
    const tue0030 = new Date('2026-12-14T19:00:00Z'); // Tue 00:30 IST, 90 min before close
    expect(openState('Mo 18:00-02:00', tue0030)).toBe('open');
    const tue0130 = new Date('2026-12-14T20:00:00Z'); // Tue 01:30 IST, 30 min before close
    expect(openState('Mo 18:00-02:00', tue0130)).toBe('closing-soon');
  });
});

describe('CAMS transform', () => {
  const point = {
    latitude: 25.4, longitude: 81.8,
    current: { time: '2026-12-15T23:00', pm2_5: 35, pm10: 37 },
    hourly: {
      time: Array.from({ length: 48 }, (_, i) => `2026-12-${14 + Math.floor(i / 24)}T${String(i % 24).padStart(2, '0')}:00`),
      pm2_5: Array.from({ length: 48 }, (_, i) => (i < 24 ? 100 : 50)),
      pm10: Array.from({ length: 48 }, () => 80),
    },
  };

  it('trailing 24h mean uses last 24h up to current time', () => {
    const est = estimateFromPoint(point);
    expect(est.basis).toBe('trailing-24h-mean');
    expect(est.pm25).toBe(50); // last 24 entries are all 50
    expect(est.pm10).toBe(80);
    expect(est.gridLat).toBe(25.4);
  });

  it('payload normalization preserves count; URL is cams_global multi-coord', () => {
    expect(parseCamsPayload([point, point])).toHaveLength(2);
    expect(parseCamsPayload(point)).toHaveLength(1);
    const url = buildCamsUrl([[81.77, 25.42], [81.83, 25.44]]);
    expect(url).toContain('domains=cams_global');
    expect(url).toContain('latitude=25.42');
    expect(url).not.toContain('us_aqi');
  });

  it('freshness thresholds 18h/36h (proposal)', () => {
    const now = Date.parse('2026-12-15T12:00:00Z');
    expect(classifyFreshness(now - 1 * 3_600_000, now)).toBe('fresh');
    expect(classifyFreshness(now - 24 * 3_600_000, now)).toBe('stale');
    expect(classifyFreshness(now - 48 * 3_600_000, now)).toBe('hidden');
  });
});

describe('local reports', () => {
  const now = Date.parse('2026-12-15T12:00:00Z');
  const mk = (daysAgo: number) => ({ id: `${daysAgo}`, zoneId: 'z1', kind: 'quiet-now' as const, createdAt: new Date(now - daysAgo * 86_400_000).toISOString() });

  it('fresh/fading/expired + prune at 90d', () => {
    expect(reportStatus(mk(1), now)).toBe('fresh');
    expect(reportStatus(mk(45), now)).toBe('fading');
    expect(reportStatus(mk(120), now)).toBe('expired');
    expect(pruneReports([mk(1), mk(120)], now)).toHaveLength(1);
  });

  it('parse validates shape, garbage -> []', () => {
    expect(parseReports('not json')).toEqual([]);
    expect(parseReports(JSON.stringify([mk(1), { bad: true }]))).toHaveLength(1);
    expect(parseReports(null)).toEqual([]);
  });
});

describe('URL state', () => {
  it('round-trips and falls back on garbage', () => {
    expect(parseUrlState('?layer=comfort&zone=node/1')).toEqual({ layer: 'comfort', zone: 'node/1' });
    expect(parseUrlState('?layer=bogus')).toEqual({ layer: 'vibe', zone: null });
    expect(parseUrlState('')).toEqual({ layer: 'vibe', zone: null });
    expect(buildUrlSearch({ layer: 'pocket', zone: 'x' })).toBe('?layer=pocket&zone=x');
  });
});

describe('intent ranking', () => {
  const zones = [
    zone('lib', 'library'),
    zone('cafe1', 'cafe', { openingHours: 'Mo-Su 00:00-23:59' }),
    zone('food1', 'restaurant', { priceBand: '₹' }),
    zone('food2', 'restaurant', { priceBand: '₹₹₹' }),
    zone('closed-cafe', 'cafe', { openingHours: 'Mo-Su 08:00-10:00' }),
  ];
  const now = new Date('2026-12-14T04:30:00Z'); // Mon 10:00 IST

  it('quiet-work: library/cafe only, closed excluded', () => {
    const hits = rankByIntent('quiet-work', zones, now, new Map());
    expect(hits.map((h) => h.zoneId)).not.toContain('closed-cafe');
    expect(hits.map((h) => h.zoneId)).not.toContain('food1');
    expect(hits.length).toBeGreaterThan(0);
  });

  it('budget-eats: ₹ before ₹₹₹', () => {
    const hits = rankByIntent('budget-eats', zones, now, new Map());
    expect(hits[0].zoneId).toBe('food1');
    expect(hits.map((h) => h.zoneId).indexOf('food2')).toBeLessThan(hits.map((h) => h.zoneId).indexOf('cafe1')); // unknown price last
  });
});
