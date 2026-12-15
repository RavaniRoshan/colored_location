import { useEffect, useMemo, useState } from 'react';
import { buildCamsUrl, comfortFromEstimate, parseCamsPayload, type CamsEstimate, type ComfortResult } from './cams';
import type { ZoneFeature } from '../seed/types';

const CACHE_KEY = 'cl-cams-v1';
const MAX_POINTS = 60; // batch cap: evenly spaced subset beyond this (noted in UI)

interface CacheEnvelope {
  fetchedAt: number;
  byZoneId: Record<string, CamsEstimate>;
}

function loadCache(): CacheEnvelope | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as CacheEnvelope) : null;
  } catch {
    return null;
  }
}

function saveCache(env: CacheEnvelope): void {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(env)); } catch { /* quota/private mode */ }
}

/**
 * Batched CAMS fetch for zone coords with localStorage last-known cache.
 * Comfort states follow classifyFreshness (fresh <18h, stale 18-36h, hidden after).
 * On fetch failure the cached envelope (if any) is served with its real age.
 */
export function useComfort(zones: ZoneFeature[]) {
  const zoneKey = zones.map((z) => z.properties.id).join(',');
  const [cache, setCache] = useState<CacheEnvelope | null>(() => loadCache());
  const [status, setStatus] = useState<'live' | 'cache' | 'fetching' | 'unavailable'>('fetching');

  useEffect(() => {
    let cancelled = false;
    const ids = zoneKey ? zoneKey.split(',') : [];
    if (!ids.length) return;
    const byId = new Map(zones.map((z) => [z.properties.id, z]));
    const stride = Math.max(1, Math.ceil(ids.length / MAX_POINTS));
    const sampled = ids.filter((_, i) => i % stride === 0).map((id) => byId.get(id)!).filter(Boolean);
    const coords = sampled.map((z) => z.geometry.coordinates as [number, number]);

    (async () => {
      try {
        const res = await fetch(buildCamsUrl(coords));
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const estimates = parseCamsPayload(await res.json());
        if (cancelled) return;
        const byZoneId: Record<string, CamsEstimate> = {};
        sampled.forEach((z, i) => { if (estimates[i]) byZoneId[z.properties.id] = estimates[i]; });
        const env: CacheEnvelope = { fetchedAt: Date.now(), byZoneId };
        saveCache(env);
        setCache(env);
        setStatus('live');
      } catch {
        if (!cancelled) setStatus(loadCache() ? 'cache' : 'unavailable');
      }
    })();
    return () => { cancelled = true; };
    // zones only via zoneKey (ids) — coords derived deterministically from ids+data load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoneKey]);

  const comfortById = useMemo(() => {
    const now = Date.now();
    const map = new Map<string, ComfortResult>();
    if (!cache) return map;
    for (const [zoneId, estimate] of Object.entries(cache.byZoneId)) {
      map.set(zoneId, comfortFromEstimate(estimate, cache.fetchedAt, now));
    }
    return map;
  }, [cache]);

  return { comfortById, status, fetchedAt: cache?.fetchedAt ?? null, sampled: zones.length > MAX_POINTS };
}
