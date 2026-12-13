# Plan: service error flow (#124)

1. Add failing tests: a typed error rejected by the model reaches the caller unchanged in `TripsService` and `ParksService`; the error handler maps it to its own status; `UpstreamNotFoundError` is not an `UpstreamUnavailableError`.
2. Delete the six catch, log and rethrow blocks in `tripsService.ts` and `parksService.ts`.
3. Make `UpstreamNotFoundError` extend `Error`. Menu and fuel-price lookups turn it back into `UpstreamUnavailableError` so they stay 503; `getVehicle` keeps 404.
4. Run lint, tests and typecheck; delete this plan.
