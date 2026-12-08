# Wrong text, API doc and README (#209)

Task 16 of `docs/superpowers/plans/2026-12-06-accounts-architecture-ux.md`.

1. Test first: `ForecastService.getForecastByParkId` keeps the park-missing message and the NWS failure message. Commit the failing test.
2. Fix `forecastService.ts`: drop the outer wrap.
3. Fix `package.json` description. Delete brace-type JSDoc and restating comments in `server/src`.
4. Rewrite `docs/Trailblzrs-Api-Design.md` from `app.ts`, the routers and the controllers.
5. Rewrite `README.md` and `server/env.example` from `loadConfig.ts` and the `import.meta.env` uses in `client/src`.
6. Run lint and both test suites.
