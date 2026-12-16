# Final design audit and README stills (#310)

## Steps

1. Run the real Express app on an in-memory MongoDB. Park data, forecasts, routes and places come from the repo's test fixtures. A local harness outside the repo does this, so no repo code changes.
2. Serve the client with Vite, then capture each screen with headless Chrome at 390 and 1280 px, in light and dark mode.
3. Audit each screen against `docs/design/2026-12-13-next-features.md`, `docs/design/voice-and-states.md`, `docs/decisions/` and `CLAUDE.md`. Measure contrast with the WCAG formula. Check focus order, focus rings and 44 px tap targets.
4. Recheck the 2026-12-06 architecture findings against the code.
5. Write `docs/audits/2026-12-16-final-design-audit.md`, with a proposed issue for each finding that needs code.
6. Delete the planning GIF and the two screenshot strips. Add new stills under `docs/design/images/` and point the README at them.

## Limits

- The map views need `VITE_GOOGLE_MAPS_BROWSER_KEY`, which this session does not have. They stay out of the stills and the audit marks them as not checked.
- Findings that need code become proposed issues. This PR fixes none of them.
