# Intent

## Why this project exists

To show, in one day, how I build a feature with an AI coding agent: a reviewed process with measurements, not a one-shot generation. The domain and stack are taken from a real job posting (agrotech SaaS: Next.js, React, TypeScript, Mapbox GL, Turf), so it is also my first hands-on work with web maps and geodata.

The demo is judged on three things, in this order:

1. **Process:** small PRs, rules for the agent, self-review, CI, a findings log and metrics.
2. **The map works:** fields can be drawn, edited, filtered and selected without bugs.
3. **Stack coverage:** the libraries of the target team, used where they fit, not forced in.

## Who the user is

**An agronomist** who opens the map, sees the fields of a farm and keeps their data correct: boundaries, crop, area. In the real product the same fields feed protection programs and a distributor's commercial proposals; here the demo stops at the field data that those workflows depend on.

## Main flow

1. Open the map and see the farm's fields on satellite imagery, coloured by crop, with name and area.
2. Draw a new field. Invalid shapes (self-crossing, tiny, overlapping a neighbour) are rejected with a clear reason.
3. Fill in the field's name and crop in a form.
4. Find a field from the table (sort, filter by crop); map and table stay in sync.
5. Fix a boundary by dragging corners; the area updates.

## Out of scope

- Real backend, database (PostGIS) and authentication. Data lives in the browser.
- Protection programs, products and commercial proposals.
- Real-time collaboration (Socket.IO).
- Mobile layout beyond "does not break".
- Import of boundaries from KML or Shapefile.

## Done when

- The main flow works on the live site (GitHub Pages) and is covered by tests.
- Every merged PR has its findings and metrics recorded.
- The README tells the story in numbers: time per PR, findings by source, what the agent missed and who caught it.
- **Deadline: 2026-12-11 evening**, the link goes into a job application. Anything unfinished by then is listed in the README as next steps rather than half-shipped.
