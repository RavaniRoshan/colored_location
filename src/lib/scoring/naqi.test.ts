import { describe, expect, it } from 'vitest';
import { bandForAqi, computeNaqi, subIndex } from './naqi';

describe('India NAQI (CPCB locked breakpoints)', () => {
  it('PM2.5 50 µg/m³ -> sub-index ~83, Satisfactory (not US Moderate/USG)', () => {
    expect(Math.round(subIndex('pm25', 50))).toBe(83);
    const r = computeNaqi({ pm25: 50 });
    expect(r?.aqi).toBe(83);
    expect(r?.band.name).toBe('Satisfactory');
    expect(r?.dominant).toBe('pm25');
  });

  it('band boundaries', () => {
    expect(bandForAqi(50).name).toBe('Good');
    expect(bandForAqi(51).name).toBe('Satisfactory');
    expect(bandForAqi(101).name).toBe('Moderately polluted');
    expect(bandForAqi(500).name).toBe('Severe');
  });

  it('worst sub-index wins and names the dominant pollutant', () => {
    const r = computeNaqi({ pm25: 15, no2: 180 });
    expect(r?.dominant).toBe('no2');
    expect(r?.aqi).toBe(200);
    expect(r?.band.name).toBe('Moderately polluted');
  });

  it('above-scale PM2.5 extrapolates final segment, caps at 500', () => {
    expect(Math.round(subIndex('pm25', 250))).toBe(400);
    expect(Math.round(subIndex('pm25', 300))).toBe(438);
    expect(subIndex('pm25', 10000)).toBeLessThanOrEqual(500);
  });

  it('no readings -> null (caller renders unavailable, never a default color)', () => {
    expect(computeNaqi({})).toBeNull();
    expect(computeNaqi({ pm25: undefined })).toBeNull();
  });

  it('rejects invalid concentrations', () => {
    expect(() => subIndex('pm25', -1)).toThrow();
    expect(() => subIndex('pm10', Number.NaN)).toThrow();
  });
});
