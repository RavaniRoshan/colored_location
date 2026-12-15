# Draft message to OpenCode mentor (Discord DM / project-intake channel)

> Ready to paste. Replace nothing — links are live. Send from the account
> registered as RavaniRoshan on events.geekhaven.in.

---

Hi, I'm RavaniRoshan (registered on Unstop + the OpenCode leaderboard portal, and in this Discord).

I've built a complete MVP for a proposed OpenCode '26 project, **colored_location** — a web map that colors places by switchable layers (vibe, typical crowd, modelled air comfort, price band, open-now) instead of generic pins, seeded for Prayagraj/IIIT-A:

- Live demo: https://ravaniroshan.github.io/colored_location/
- Code + research: https://github.com/RavaniRoshan/colored_location
- Demo GIF: https://github.com/RavaniRoshan/colored_location/blob/main/demo/demo.gif

Highlights from the build (all measured, see `research/colored_location.md`):
- Real OSM snapshot seed: 333 named POIs in the Prayagraj bbox; no backend, no API keys (MapLibre + OpenFreeMap, Open-Meteo CAMS for modelled air, India NAQI bands recomputed — honestly labeled as estimates, never as station readings)
- 24 unit tests, CI + Pages deploy via GitHub Actions, list-mirror accessibility, offline shell
- Issue ladder already designed (OFA / first-come / competitive) in the repo's CONTRIBUTING

I'd like to propose it as an OpenCode project under `opencodeiiita`. Could you please confirm:
1. The current new-project intake channel/process and deadline
2. Whether you'd be willing to mentor, or who the right mentor is
3. The exact PR first-line format the bot expects (`Issue: #n` per the rulebook) and the governing FCFS deadline variant for a new repo
4. The allowed points-label set to use when I open the issue ladder

Happy to adjust scope/structure however you prefer. Thank you!
