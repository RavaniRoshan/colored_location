# colored_location — Week-0 Goal Loop

## Tasks
- [x] T1 Repo init: git, .gitignore, loop state (done at creation), README + CONTRIBUTING proposal-ready
- [x] T2 Stack spike scaffold: Vite + React 18 + TS, maplibre-gl 6.22.0 + react-map-gl 8.1.3, OpenFreeMap style via env, Vite worker setup
- [x] T3 Spike gates: WebGL2-unavailable fallback UI; light/dark style swap with GeoJSON layer carry-over; seed points rendered colored (clustered Source); list-mirror select -> map flyTo. NOTE: code paths verified by build/serve; on-device visual check still pending owner.
- [x] T4 Production build passes; MapLibre worker asset present in dist/ (maplibre-gl-worker-*.js, served HTTP 200)
- [x] T5 Seed schema/types + pipeline script (bbox/category filter + provenance) + Prayagraj sample snapshot -> public/seed.geojson, validated (5 anchors; real Overpass fetch script ready — both public instances returned 502 at-capacity on 2026-12-15, retry pending, sample clearly labelled in meta)
- [x] T6 Scoring engine: India NAQI locked breakpoints + sub-index interpolation + dominant pollutant; signal aggregation with missing-signal renormalization + buckets; unit tests (PM2.5 50 -> AQI 83 Satisfactory) — 10/10 pass
- [x] T7 Verification sweep: npm test + npm run build + seed validation + preview smoke (/, seed.geojson, worker all 200); git commit; loop log updated

## Completion
- [x] ALL_TASKS_COMPLETE
