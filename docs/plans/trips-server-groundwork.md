# Server groundwork for editing and deleting trips (#162)

1. Test first: errorHandler cases for 410 and 412, forecast 404 and 503, `GET /api/trips/:id/route` through `createTripsRouter` with its rate limit.
2. Merge `utils/httpErrors.ts` and `utils/errorResponses.ts` into `errors.ts`; add `GoneError` and `PreconditionFailedError`; update every import.
3. Fold `routes/tripRouteRouter.ts` into `createTripsRouter(tripsController, tripRouteController, limits)`; drop the `tripRoute` router and three limit lines from `app.ts`; `index.ts` passes the limits to `buildRouters`.
4. Type `Trip.route` as `StoredRoute | LegacyRoute`; narrow in `tripRouteService.ts` instead of casting.
5. `ForecastService` throws `NotFoundError('Park')` and `UpstreamUnavailableError`; update `docs/Trailblzrs-Api-Design.md`.
6. Run lint, typecheck and tests in `client/` and `server/`.
7. Delete this plan in the last commit.
