# Contributing to colored_location

Proposal-ready rules for OpenCode '26 participation. **Pending mentor confirmation**
(see checklist in `research/colored_location.md` §8) — where this file and a mentor's
instructions conflict, the mentor wins.

## Setup (one command path, zero API keys)

```bash
npm install
npm run dev     # app on seed data only
npm test        # must pass before opening a PR
npm run build   # must pass before opening a PR
```

No Firebase/emulator/per-contributor backend setup. Ever.

## Issue types

- **Open-for-all (OFA):** no claim needed; every valid, unique PR earns points.
- **First-come (FCFS):** comment to claim and **wait for mentor assignment**.
  Max **3 FCFS held across all OpenCode repos, 1 in this repo** at any time.
  Deadline: **2 days from assignment + max 12h extension approved by the mentor
  in the issue**. Miss it and the issue is unassigned; you cannot re-claim it
  in this edition. Open your PR before the deadline — progress comments do not
  extend it unless the mentor says so in the issue.
- **Competitive:** no claim; submit by the deadline in the issue; only the best
  PR (mentor's choice) earns points.

## Pull requests — the rules that decide merges

1. Fork first; one issue per PR; only touch files listed in the issue.
2. **First line of the PR description must be exactly:**
   `Issue: #<issue_number>`
   Wrong format = points do not update on the leaderboard, even if merged.
3. Meaningful PR title (Conventional Commits encouraged: `feat:`, `fix:`, `test:`, `docs:`).
4. No merge conflicts; sync your fork before starting.
5. UI PRs: screenshot or GIF at a stated viewport. Feature PRs: tests
   (core scoring modules target ≥80% line coverage). Bug fixes: regression test.
6. Never commit directly to `main`. Never merge your own PR — mentors merge.
7. Fix review comments in the **same** PR. Do not close/reopen unless a mentor asks.
8. No unrelated reformatting, no commented-out code, no secrets/keys in code.

## Data rules

- Seed data ships from snapshots with provenance (`public/seed.meta.json`); never
  add runtime calls to public Overpass or keyed APIs from browser code.
- Missing data renders as *unknown*, never as a confident color.
- New layer claims need a measured bbox count first (see research Appendix E).
