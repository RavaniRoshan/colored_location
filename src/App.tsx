import { useEffect, useMemo, useState } from 'react';
import MapSpike from './MapSpike';
import type { ZoneFeature } from './lib/seed/types';
import { LAYER_IDS, buildUrlSearch, parseUrlState, type LayerId } from './lib/urlState';
import { LAYER_LABELS, layerLegend, zoneVisual, type ZoneVisual } from './lib/layers';
import { INTENT_IDS, INTENT_LABELS, rankByIntent, type IntentId } from './lib/intents';
import { useComfort } from './lib/comfort/useComfort';
import {
  clearReports, loadReports, reportKindLabel, reportStatus, saveReports,
  type LocalReport, type ReportKind,
} from './lib/reports';

/** Embedded anchors so the list-mirror works before/without a fetched seed. */
const SAMPLE_ZONES: ZoneFeature[] = [
  {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [81.7713, 25.4278] },
    properties: {
      id: 'seed/iiita-main-gate', name: 'IIIT-A Main Gate (sample)', category: 'landmark',
      openingHours: null, lit: 'yes', priceBand: null, verifiedAt: '2026-12-15',
    },
  },
  {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [81.782, 25.451] },
    properties: {
      id: 'seed/jhalwa-eatery', name: 'Jhalwa market eatery (sample)', category: 'restaurant',
      openingHours: 'Mo-Su 08:00-22:00', lit: 'yes', priceBand: '₹', verifiedAt: '2026-12-15',
    },
  },
  {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [81.83, 25.449] },
    properties: {
      id: 'seed/prayagraj-junction-area', name: 'Prayagraj Junction area (sample)', category: 'transport',
      openingHours: null, lit: null, priceBand: null, verifiedAt: '2026-12-15',
    },
  },
];

function initialTheme(): 'light' | 'dark' {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

export default function App() {
  const [zones, setZones] = useState<ZoneFeature[]>(SAMPLE_ZONES);
  const [seedNote, setSeedNote] = useState('sample anchors (seed.geojson not loaded)');
  const [theme, setTheme] = useState<'light' | 'dark'>(initialTheme);
  const [intent, setIntent] = useState<IntentId | null>(null);
  const [reports, setReports] = useState<LocalReport[]>(() => loadReports());
  const [reportKind, setReportKind] = useState<ReportKind>('quiet-now');
  const [now, setNow] = useState(() => new Date());

  const initial = useMemo(() => parseUrlState(window.location.search), []);
  const [layer, setLayer] = useState<LayerId>(initial.layer);
  const [selectedId, setSelectedId] = useState<string | null>(initial.zone);

  const { comfortById, status: comfortStatus, fetchedAt, sampled } = useComfort(zones);

  // Refresh time-derived layers (typical crowd, open-now) every minute.
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('seed.geojson')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((fc) => {
        if (!cancelled && fc?.type === 'FeatureCollection' && Array.isArray(fc.features) && fc.features.length) {
          setZones(fc.features as ZoneFeature[]);
          setSeedNote(`seed.geojson · ${fc.features.length} zones`);
        }
      })
      .catch(() => { /* keep sample anchors; list-mirror stays functional */ });
    return () => { cancelled = true; };
  }, []);

  // Drop URL-selected zone ids that do not exist in the loaded seed.
  useEffect(() => {
    if (selectedId && !zones.some((z) => z.properties.id === selectedId)) setSelectedId(null);
  }, [zones, selectedId]);

  // URL is shareable state: ?layer=&zone= (replaceState, no history spam).
  useEffect(() => {
    window.history.replaceState(null, '', buildUrlSearch({ layer, zone: selectedId }));
  }, [layer, selectedId]);

  const visuals = useMemo(() => {
    const map = new Map<string, ZoneVisual>();
    for (const z of zones) {
      map.set(z.properties.id, zoneVisual(z, layer, comfortById.get(z.properties.id) ?? null, theme, now));
    }
    return map;
  }, [zones, layer, comfortById, theme, now]);

  const zoneColors = useMemo(() => {
    const out: Record<string, string> = {};
    for (const [id, v] of visuals) out[id] = v.color;
    return out;
  }, [visuals]);

  const intentHits = useMemo(
    () => (intent ? rankByIntent(intent, zones, now, comfortById) : []),
    [intent, zones, now, comfortById],
  );

  const orderedZones = useMemo(() => {
    if (!intent) return zones;
    const rank = new Map(intentHits.map((h, i) => [h.zoneId, i]));
    return [...zones].sort((a, b) => (rank.get(a.properties.id) ?? 999) - (rank.get(b.properties.id) ?? 999));
  }, [zones, intent, intentHits]);

  const selected = zones.find((z) => z.properties.id === selectedId) ?? null;
  const selectedVisual = selected ? visuals.get(selected.properties.id) : null;
  const selectedReports = reports.filter((r) => r.zoneId === selectedId);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('cl-theme', next); } catch { /* private mode */ }
    setTheme(next);
  };

  const addReport = () => {
    if (!selectedId) return;
    const report: LocalReport = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      zoneId: selectedId,
      kind: reportKind,
      createdAt: new Date().toISOString(),
    };
    const next = [report, ...reports];
    setReports(next);
    saveReports(next);
  };

  const wipeReports = () => {
    clearReports();
    setReports([]);
  };

  return (
    <main className="layout">
      <header className="topbar">
        <h1>colored_location</h1>
        <button type="button" onClick={toggleTheme} aria-pressed={theme === 'dark'}>
          {theme === 'dark' ? '☀ Light map' : '🌙 Dark map'}
        </button>
      </header>

      <div className="controls" role="group" aria-label="Map layer">
        {LAYER_IDS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={layer === id}
            onClick={() => setLayer(id)}
          >
            {LAYER_LABELS[id]}
          </button>
        ))}
      </div>

      <div className="controls" role="group" aria-label="Intent presets">
        {INTENT_IDS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={intent === id}
            onClick={() => setIntent(intent === id ? null : id)}
          >
            {INTENT_LABELS[id]}
          </button>
        ))}
        {intent && <span className="hint">Ranked for: {INTENT_LABELS[intent]}</span>}
      </div>

      {layer === 'comfort' && (
        <p className="comfort-status" role="status">
          {comfortStatus === 'live' && `Modelled air (CAMS ~45 km) · fetched ${fetchedAt ? new Date(fetchedAt).toLocaleString('en-IN') : ''} · not a CPCB station reading`}
          {comfortStatus === 'cache' && 'Showing last fetched model run (stale) — colours grey out after 18h, hide after 36h.'}
          {comfortStatus === 'fetching' && 'Fetching modelled air estimate…'}
          {comfortStatus === 'unavailable' && 'Air estimate unavailable — no recent CAMS model run. Zones show unknown, never a guessed colour.'}
          {sampled && ' · sampled subset of zones for the batch request'}
        </p>
      )}

      <section className="content">
        <div className="map-side">
          <MapSpike zones={zones} zoneColors={zoneColors} selectedId={selectedId} theme={theme} onSelect={setSelectedId} />
          <div className="legend" aria-label={`${LAYER_LABELS[layer]} legend`}>
            <strong>{LAYER_LABELS[layer]}</strong>
            {layerLegend(layer, theme).map((e) => (
              <span key={e.label} className="legend-item">
                <span className="swatch" style={{ background: e.color }} aria-hidden="true" />
                {e.label}
              </span>
            ))}
          </div>
        </div>

        {/* List is the source of truth (a11y): every zone operable without the map. */}
        <aside className="panel" aria-label="Zones list">
          <p className="seed-note">{seedNote}</p>
          <ul className="zone-list" aria-live="polite">
            {orderedZones.map((z) => {
              const hit = intentHits.find((h) => h.zoneId === z.properties.id);
              return (
                <li key={z.properties.id}>
                  <button
                    type="button"
                    className="zone-item"
                    aria-pressed={z.properties.id === selectedId}
                    onClick={() => setSelectedId(z.properties.id)}
                  >
                    <strong><span className="swatch" style={{ background: visuals.get(z.properties.id)?.color }} aria-hidden="true" /> {z.properties.name}</strong>
                    <span>{z.properties.category} · {visuals.get(z.properties.id)?.label}</span>
                    {hit && <span className="intent-reason">★ {hit.reason}</span>}
                  </button>
                </li>
              );
            })}
          </ul>

          {selected && selectedVisual && (
            <div className="zone-detail" role="region" aria-label={`Details: ${selected.properties.name}`}>
              <h2>{selected.properties.name}</h2>
              <p className="visual-label"><span className="swatch" style={{ background: selectedVisual.color }} aria-hidden="true" /> {selectedVisual.label}</p>
              <h3>Why this color?</h3>
              <ul className="why-list">
                {selectedVisual.why.map((line) => <li key={line}>{line}</li>)}
              </ul>
              <dl>
                <dt>Category</dt><dd>{selected.properties.category}</dd>
                <dt>Opening hours (seed)</dt><dd>{selected.properties.openingHours ?? 'Unknown — not reported as closed'}</dd>
                <dt>Street lighting (seed)</dt><dd>{selected.properties.lit ?? 'Unknown — not reported as unlit'}</dd>
                <dt>Price band (curated)</dt><dd>{selected.properties.priceBand ?? 'Unknown'}</dd>
                <dt>Verified</dt><dd>{selected.properties.verifiedAt}</dd>
              </dl>

              <div className="report-box">
                <h3>Report what you see (this device only)</h3>
                <p className="hint">Your report stays on this device — it cannot recolor the map for others. Reports fade after 30 days and are dropped after 90.</p>
                <label>
                  Observation{' '}
                  <select value={reportKind} onChange={(e) => setReportKind(e.target.value as ReportKind)}>
                    <option value="quiet-now">Quiet now</option>
                    <option value="crowded-now">Crowded now</option>
                    <option value="well-lit-now">Well-lit now</option>
                    <option value="open-now">Open now</option>
                    <option value="closed-now">Closed now</option>
                  </select>
                </label>{' '}
                <button type="button" onClick={addReport}>Add report</button>
                {selectedReports.length > 0 && (
                  <>
                    <ul className="my-reports">
                      {selectedReports.map((r) => (
                        <li key={r.id}>
                          {reportKindLabel(r.kind)} · {new Date(r.createdAt).toLocaleString('en-IN')}
                          {reportStatus(r, Date.now()) === 'fading' ? ' · fading' : ''}
                        </li>
                      ))}
                    </ul>
                    <button type="button" onClick={wipeReports}>Clear all my reports</button>
                  </>
                )}
              </div>
            </div>
          )}
        </aside>
      </section>

      <footer className="attribution">
        Basemap © OpenFreeMap / © CARTO, © OpenMapTiles — Data from OpenStreetMap contributors (ODbL). Air: CAMS via Open-Meteo (CC-BY 4.0), modelled estimates. Seed provenance in seed.meta.json.
      </footer>
    </main>
  );
}
