import { describe, expect, it } from 'vitest';
import { aggregateLayer, bucketForScore, freshnessFactor, type Signal } from './score';

const sig = (key: string, value: number | null, weight = 1, ageHours?: number): Signal => ({
  key, label: key, value, weight, ageHours,
});

describe('signal aggregation', () => {
  it('all missing -> null (render neutral/hidden, never a confident color)', () => {
    expect(aggregateLayer([sig('a', null), sig('b', null)])).toBeNull();
  });

  it('renormalizes weights over present signals and reports coverage', () => {
    const r = aggregateLayer([sig('a', 100, 1), sig('b', null, 3), sig('c', 50, 1)]);
    expect(r?.score).toBe(75);
    expect(r?.coverage).toBeCloseTo(0.4); // present weight 2 of total 5
    expect(r?.dominantLow.key).toBe('c');
    expect(r?.missing.map((s) => s.key)).toEqual(['b']);
  });

  it('freshness discounts confidence (24h half-life proposal)', () => {
    expect(freshnessFactor(undefined)).toBe(1);
    expect(freshnessFactor(24)).toBeCloseTo(0.5);
    const fresh = aggregateLayer([sig('a', 80, 1, 0)]);
    const stale = aggregateLayer([sig('a', 80, 1, 48)]);
    expect(stale!.confidence).toBeLessThan(fresh!.confidence);
    expect(stale!.score).toBe(fresh!.score); // staleness hits confidence, not the score
  });

  it('buckets are intensity-only with inclusive boundaries', () => {
    expect(bucketForScore(0).name).toBe('Very low');
    expect(bucketForScore(20).name).toBe('Very low');
    expect(bucketForScore(21).name).toBe('Low');
    expect(bucketForScore(100).name).toBe('Very high');
  });
});
