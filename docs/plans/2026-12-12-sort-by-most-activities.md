# Sort the whole catalog by most activities (#37)

## Server

- `requestValidation.ts` gains `validateParkSort`: a missing `sort` passes `name`, and any value other than `name` or `activities` fails.
- `ParksController.getParks` validates `sort` and throws `ValidationError` on a failure, as `listTrips` does for `limit`.
- `ParksService.getParks` keeps `find` sorted by name for `name`. For `activities` it runs an aggregation: `$match`, `$addFields` with the size of `activities`, `$sort` by that count descending then name, `$skip`, `$limit`, and `$project` to drop the count. No stored field or migration is needed.
- Tests: a new `parksService.test.ts` with a stub model, and `parks.integration.ts` cases for the 400s and for the order on a MongoDB memory server.

## Client

- `ParksPageQuery` gains `sort`, and `ParksApi.getParks` sends it.
- `useParksPage` puts `sort` in its query key and passes it on.
- `ParksList` passes `sortBy` to `useParksPage` and sorts only the saved list, which is not paged.
- Tests: `ParksApi.test.ts` and `parksQueries.test.tsx` show the sort reaching the API class.

## Screenshots

Before from `origin/main` and after from this branch, at 390 and 1280 px, with "Most activities" chosen, under `docs/screenshots/37/`.
