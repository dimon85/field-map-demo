# Review checklist

Run before every "ready for review". Each problem found goes into `agent-log.md` with `Found by: agent-review`.

## Correctness

- Every acceptance criterion of the slice is met and covered by a test.
- Edge cases: empty list, one item, invalid geometry, failed request, slow request.
- State stays consistent between map, table and form after every action, including cancel and undo.

## Performance

- No component re-renders the whole map or table on hover or pointer move. Check with React DevTools Profiler when in doubt.
- Map styling changes go through layer properties or `feature-state`, not by rebuilding the GeoJSON source.
- Heavy geometry (Turf) runs once per change, not per render; memoize where it is called often.
- Map code is loaded with dynamic import; the first page load does not pull MapLibre if it is not on screen.
- Bundle size: note `pnpm build` output in the PR when a dependency is added.

## Security

- No `dangerouslySetInnerHTML`; user text (field names) is rendered as text.
- Data from storage or the (fake) API is parsed with Zod before use; bad data fails loudly, not silently.
- New dependencies: maintained, widely used, no install scripts unless approved in `pnpm-workspace.yaml`.
- No secrets, tokens or personal data in code, commits or screenshots.
- Third-party resources (tiles, fonts) are listed in the PR.

## Accessibility

- Every control reachable and usable by keyboard; visible focus.
- Inputs have labels; errors are announced (`role="alert"` or `aria-live`).
- The map is not the only way to do something: every field can also be selected from the table.
- Colour is not the only signal (crop colours also have text).

## Tests

- Business rules: unit tests.
- Components: Testing Library, by role and label, not by class names.
- Map interactions: Playwright e2e once the map exists.
