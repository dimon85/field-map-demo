# Field map demo

A small field-management map: draw farm fields as polygons, edit them, filter by crop.

Built step by step in small reviewed pull requests, as practice for agent-assisted development. Process, decisions and measurements will live in `docs/`.

Stack: Next.js (App Router, static export), React, TypeScript, Tailwind CSS, Vitest. More is added per pull request.

## Run

Requires Node 24 and pnpm (version pinned in `package.json`, `corepack enable` picks it up).

```bash
pnpm install
pnpm dev        # http://localhost:3000/field-map-demo
pnpm check      # types + lint
pnpm test       # unit tests
pnpm build      # static export to out/
```

Deployed to GitHub Pages on every push to `main`.
