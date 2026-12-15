# colored_location

**Google Maps tells you *where* places are. `colored_location` tells you *how places feel right now* — painted on the map in color.**

A web map where zones and places are colored by switchable layers — Vibe, Crowd,
Comfort (air quality + heat), Pocket (price band), Open-Now — seeded hyper-locally
for students and newcomers in Prayagraj / IIIT-Allahabad. Built stateless-first:
an offline-filtered OpenStreetMap seed, modeled air quality labeled honestly,
and device-local reports. No confident color is ever drawn from missing data.

> Status: **Week-0 foundation** (stack spike + seed pipeline + scoring engine).
> Full research and planning: [`research/colored_location.md`](research/colored_location.md).
> This repo is being prepared for proposal as an OpenCode '26 project
> (GeekHaven, IIIT Allahabad); see `CONTRIBUTING.md`.

## Quick start

```bash
npm install
npm run dev        # Vite dev server
npm test           # scoring / NAQI unit tests
npm run build      # production build (verifies MapLibre worker bundling)
```

## How it works (Week-0)

- **Map:** MapLibre GL JS + react-map-gl on OpenFreeMap styles (env-configurable
  `VITE_MAP_STYLE_URL`, default Liberty). If WebGL2 is unavailable or the worker
  fails, the app falls back to a list-only view instead of a blank canvas.
- **Seed data:** `scripts/build-seed.mjs` filters an OSM-derived snapshot to the
  Prayagraj bbox and emits `public/seed.geojson` plus provenance metadata
  (source, snapshot timestamp, ODbL attribution). Runtime never queries public
  Overpass.
- **Scoring:** `src/lib/scoring/` — India NAQI bands recomputed from
  concentrations (CPCB breakpoints, worst sub-index wins) and a signal
  aggregation engine with missing-signal renormalization. Air-quality output
  from CAMS modeling is always labeled an estimate, never a station reading.
- **Accessibility:** the zone list is the source of truth; the map mirrors it.
  Color is never the only signal (icons + text everywhere).

## Honest-data rules

- Crowd layer shows *typical* patterns from seeded labels, labeled as such — there is no live crowd API.
- Missing `opening_hours` means *unknown*, never closed. Missing `lit` means *unknown*, never unlit.
- Area labels describe observables ("well-lit now", "open now"), never verdicts ("unsafe area").

## Licence / attribution

Seed data derived from OpenStreetMap contributors, available under ODbL.
See `public/seed.meta.json` for per-snapshot provenance. Code licence: MIT (TBD on org transfer).
