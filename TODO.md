# colored_location — Full Build Goal Loop (Iteration 2)

## Tasks
- [x] T1-T7 Week-0 foundation (iteration 1, commit cab089d): spike, seed pipeline, NAQI/scoring tests
- [x] T8 Real seed snapshot retry attempted 2026-12-15 (both public Overpass instances 502 at-capacity; query syntax fixed to audit-proven form) — sample fallback stands, clearly labelled; fetch script ready to re-run
- [x] T9 Pure logic: crowd typical heuristic, opening-hours parser (IST), CAMS transform (trailing-24h -> NAQI), layer scoring/colors, local reports model, URL-state parse, intent ranking
- [x] T10 Unit tests for T9 logic — 24/24 pass (fixed: 2-letter day tokens, Intl weekday slice, overnight/closing-soon semantics)
- [x] T11 Comfort adapter runtime: batched Open-Meteo CAMS fetch (multi-coord, cams_global, past_days=1), localStorage cache, fresh<18h/stale<36h/hidden states; live API shape verified by curl 2026-12-15
- [x] T12 UI: layer switcher (Vibe/Crowd/Comfort/Pocket/Open-Now) + legend, intent chips, explain-my-color zone card, local report form, list-mirror parity with text twins
- [x] T13 URL state (?layer=&zone=) sync via replaceState + malformed fallback + stale-zone pruning
- [x] T14 Offline shell: service worker (prod-only registration) + offline.html, seed cache-first, data-route 503 JSON, previously-viewed tiles only (no prefetch)
- [x] T15 Final verification: npm test 24/24 + npm run build + seed validate + preview smoke (/, seed.geojson, seed.meta.json, sw.js, offline.html, worker all 200); README updated to full-build status
- [x] T16 Git commit(s); loop state complete

## Known pending (external/manual, recorded not hidden)
- Real Overpass snapshot: retry `node scripts/fetch-snapshot.mjs` when capacity allows (502 on 2026-12-15)
- On-device visual check: WebGL2 fallback, theme swap, SW offline behavior on a real phone/browser
- CAMS-vs-CPCB validation against Jhunsi/MNNIT/Nagar Nigam stations (Comfort wording stays "estimated" until done)

## Completion
- [x] ALL_TASKS_COMPLETE
