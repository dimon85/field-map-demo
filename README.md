# Field map demo

A small field-management map: draw farm fields on satellite imagery, edit their boundaries, keep their data correct.

**Live:** https://dimon85.github.io/field-map-demo/

![Field map: fields table on the left, satellite map with fields in the middle, field details on the right](docs/screenshot.jpg)

Built in one day with an AI coding agent, in 19 small pull requests that I reviewed one by one. The point is the process as much as the map: why and how is in [`docs/intent.md`](docs/intent.md).

## What it does

- **Draw a field.** Invalid shapes are rejected with a reason: self-crossing, too small, too large (over 10 000 ha), overlapping a neighbour.
- **Edit a boundary** by dragging corners, dragging midpoints to add corners, right-clicking to delete one. Same validation; Save is disabled until something changes.
- **Field details** in a side panel: name and cadastral number (unique, validated, trimmed), crop, area; delete with confirmation.
- **Table and map stay in sync:** select or hover in either; crop filter with counts; sortable, virtualised table.
- **Saved in the browser** (`localStorage`). Stored data is validated on load; when storage is full the app keeps working and says so.
- **Load test button:** "+1000 test fields", to see how far it scales.

## Stack

Next.js (App Router, static export to GitHub Pages), React 19, TypeScript, Tailwind CSS.
Map: MapLibre GL via react-map-gl, Terra Draw for drawing and editing, Turf and polylabel for geometry.
State and forms: Zustand (persisted), React Hook Form with Zod, Radix primitives, TanStack Table and TanStack Virtual.
Tests: Vitest with Testing Library, Playwright end to end. CI runs types, lint, unit tests, build and e2e on every PR.

## How it was built

- **Rules for the agent** in [`CLAUDE.md`](CLAUDE.md), including pitfalls added after each mistake: a regression test must fail on the old code; no fixed waits for the map camera; read the installed typings, not memory.
- **One PR, one reviewable change.** The agent self-reviews against [`docs/review-checklist.md`](docs/review-checklist.md), runs `check`, `test`, `build` and `e2e`, and stops. I review, then say commit. I merge.
- **Every problem is logged** in [`docs/agent-log.md`](docs/agent-log.md) with who found it.
- **Numbers** are generated from GitHub and the log by `pnpm metrics` into [`docs/metrics.md`](docs/metrics.md).

| | |
|---|---|
| Merged PRs | 19 |
| Start to merge, total | 339 min (about 18 min per PR) |
| My review time, total | 74 min (about 4 min per PR) |
| Problems found | 46 |
| Found by me in review | 12 (26%) |
| Found by the agent's self-review | 11 (24%) |
| Found by tests, typecheck, build, CI, load test | 23 (50%) |
| CI runs on PRs / failed | 23 / 1 |

What I caught was mostly product and UX: the agent scaffolded the wrong framework, the field form ended up out of view, two fields could share a name, edge cases (huge fields, line breaks in names) were missing, and a "Style is not done loading" error the agent first blamed on a stale tab.

## Load test

`pnpm stress` adds fields 1000 at a time in a production build and measures each step ([`docs/stress.md`](docs/stress.md)). The first run, in PR 15, found three problems; PRs 16–19 fixed them one at a time:

| At 10 000 fields | Before (PR 15–16 runs) | Now |
|---|---|---|
| Store update without a data change | 5.1 ms (every field serialised) | 0.1 ms |
| Table rows in the DOM | 10 003 | 27 |
| Add 1000 fields, until paint | 346 ms | 267 ms |
| Storage full (about 20 000 fields) | uncaught error | warning, app keeps working |

Still open: hovering a table row takes about 80 ms at 10 000 fields in the load test, while a separate probe measures 25 ms. The cause is not found yet; it is logged, not guessed.

The map itself was never the bottleneck: MapLibre tiles the data and draws only what is in view. A farm (tens to hundreds of fields) or an agroholding (thousands) is comfortable; at tens of thousands of parcels the next steps would be vector tiles from a server and a spatial index for validation.

## Run

Requires Node 24 and pnpm (version pinned in `package.json`; `corepack enable` picks it up).

```bash
pnpm install
pnpm dev        # http://localhost:3000/field-map-demo
pnpm check      # types + lint
pnpm test       # unit tests
pnpm build      # static export to out/
pnpm e2e        # Playwright against the build
pnpm stress     # load test, writes docs/stress.md
pnpm metrics    # process metrics from GitHub, writes docs/metrics.md
```

Deployed to GitHub Pages on every push to `main`.
