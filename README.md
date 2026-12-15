# colored_location

**Google Maps tells you *where* places are. `colored_location` tells you *how places feel right now* — painted on the map in color.**

A web map where zones and places are colored by switchable layers — Vibe, Crowd,
Comfort (air quality + heat), Pocket (price band), Open-Now — seeded hyper-locally
for students and newcomers in Prayagraj / IIIT-Allahabad. Built stateless-first:
an offline-filtered OpenStreetMap seed, modeled air quality labeled honestly,
and device-local reports. No confident color is ever drawn from missing data.

> **Live demo:** https://ravaniroshan.github.io/colored_location/ · **Repo:** https://github.com/RavaniRoshan/colored_location
>
> ![colored_location demo](demo/demo.gif)

### Screenshots

| Comfort layer (live CAMS → India NAQI) | "Why this color?" explain-my-color card |
|---|---|
| ![Comfort layer](docs/demo-comfort.png) | ![Explain-my-color card](docs/demo-detail.png) |

| Dark map (generated dark style) |
|---|
| ![Dark map](docs/demo-dark.png) |

Full walkthrough video: [`demo/demo.webm`](demo/demo.webm)
>
> Status: **Full MVP built** (iteration 2 of the goal loop): all five layers,
> explain-my-color cards, intent presets, URL state, device-local reports, offline shell.
> Seed currently builds from a labelled sample snapshot (5 anchors) — re-run
> `node scripts/fetch-snapshot.mjs` when public Overpass capacity allows (it was
> 502 at-capacity on 2026-12-15; see research Appendix E for measured bbox counts).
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

## How it works

- **Map:** MapLibre GL JS + react-map-gl on OpenFreeMap styles (env-configurable
  light/dark style URLs). WebGL2-unavailable or tile failure → list-only fallback,
  never a blank canvas. Production service worker (`public/sw.js`) caches the app
  shell + seed; tiles only for previously-viewed areas.
- **Layers:** switchable chips — 🌿 Vibe · 👥 Crowd (typical, not live) ·
  🍃 Comfort (CAMS-modelled India NAQI, trailing-24h means, fresh/stale/hidden
  by age) · ₹ Pocket (curated bands only) · 🕒 Open-Now (seed hours, unknown ≠ closed).
  Every color has a text twin in the legend, list, and "Why this color?" card
  with per-signal provenance. Intent presets (📚 Quiet to work / 🌿 Calm evening /
  🍽 Budget eats) rank zones over the same signals.
- **Seed data:** `scripts/build-seed.mjs` filters an OSM snapshot to the Prayagraj
  bbox + curated price bands → `public/seed.geojson` + provenance meta. Runtime
  never queries public Overpass.
- **Scoring:** `src/lib/scoring/` (CPCB NAQI, worst sub-index wins; signal
  aggregation with missing-signal renormalization) + `src/lib/crowd.ts`
  (typical-pattern priors, always labeled) + `src/lib/openingHours.ts`.
- **Reports:** device-local only (localStorage), fade 30d / expire 90d, erasable.
  They never affect anyone else's map.
- **URL state:** `?layer=comfort&zone=node/123` — shareable, malformed values fall back safely.
- **Accessibility:** the zone list is the source of truth; the map mirrors it.
  Color is never the only signal (swatch + words everywhere, aria-pressed chips).

## Honest-data rules

- Crowd layer shows *typical* patterns from seeded labels, labeled as such — there is no live crowd API.
- Missing `opening_hours` means *unknown*, never closed. Missing `lit` means *unknown*, never unlit.
- Area labels describe observables ("well-lit now", "open now"), never verdicts ("unsafe area").

## Licence / attribution

Seed data derived from OpenStreetMap contributors, available under ODbL.
See `public/seed.meta.json` for per-snapshot provenance. Code licence: MIT (TBD on org transfer).
