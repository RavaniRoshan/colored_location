import { useEffect, useState } from 'react';
import MapSpike from './MapSpike';
import type { ZoneFeature } from './lib/seed/types';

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
    geometry: { type: 'Point', coordinates: [81.83, 25.449] },
    properties: {
      id: 'seed/prayagraj-junction-area', name: 'Prayagraj Junction area (sample)', category: 'transport',
      openingHours: null, lit: null, priceBand: null, verifiedAt: '2026-12-15',
    },
  },
];

function initialTheme(): 'light' | 'dark' {
  const t = document.documentElement.dataset.theme;
  return t === 'dark' ? 'dark' : 'light';
}

export default function App() {
  const [zones, setZones] = useState<ZoneFeature[]>(SAMPLE_ZONES);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(initialTheme);
  const [seedNote, setSeedNote] = useState('sample anchors (seed.geojson not loaded)');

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

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('cl-theme', next); } catch { /* private mode */ }
    setTheme(next);
  };

  const selected = zones.find((z) => z.properties.id === selectedId) ?? null;

  return (
    <main className="layout">
      <header className="topbar">
        <h1>colored_location <span className="tag">Week-0 spike</span></h1>
        <button type="button" onClick={toggleTheme} aria-pressed={theme === 'dark'}>
          {theme === 'dark' ? '☀ Light map' : '🌙 Dark map'}
        </button>
      </header>

      <section className="content">
        <MapSpike zones={zones} selectedId={selectedId} theme={theme} onSelect={setSelectedId} />

        {/* List is the source of truth (a11y): every zone operable without the map. */}
        <aside className="panel" aria-label="Zones list">
          <p className="seed-note">{seedNote}</p>
          <ul className="zone-list">
            {zones.map((z) => (
              <li key={z.properties.id}>
                <button
                  type="button"
                  className="zone-item"
                  aria-pressed={z.properties.id === selectedId}
                  onClick={() => setSelectedId(z.properties.id)}
                >
                  <strong>{z.properties.name}</strong>
                  <span>{z.properties.category}</span>
                </button>
              </li>
            ))}
          </ul>
          {selected && (
            <div className="zone-detail" role="region" aria-label={`Details: ${selected.properties.name}`}>
              <h2>{selected.properties.name}</h2>
              <dl>
                <dt>Category</dt><dd>{selected.properties.category}</dd>
                <dt>Opening hours</dt><dd>{selected.properties.openingHours ?? 'Unknown — not reported as closed'}</dd>
                <dt>Street lighting</dt><dd>{selected.properties.lit ?? 'Unknown — not reported as unlit'}</dd>
                <dt>Price band</dt><dd>{selected.properties.priceBand ?? 'Unknown'}</dd>
                <dt>Verified</dt><dd>{selected.properties.verifiedAt}</dd>
              </dl>
            </div>
          )}
        </aside>
      </section>
      <footer className="attribution">
        Map © OpenFreeMap © OpenMapTiles — Data from OpenStreetMap contributors (ODbL). Seed snapshot provenance in seed.meta.json.
      </footer>
    </main>
  );
}
