# Task 11: favourites heart, Saved chip and greeting (#206)

Source: Task 11 in `docs/superpowers/plans/2026-12-06-accounts-architecture-ux.md`.

## Design

- `FavoritesApi` takes `Pick<typeof axios, 'get' | 'put' | 'delete'>`, and `Apis.favorites` carries it.
- `useFavorites` reads `['favorites']`. `useToggleFavorite` updates that list at once and undoes only its own park on error. Its `networkMode` is `'always'`, so an offline toggle fails at once.
- `HeartButton` shows the failure in a `role="status"` line: 429, 404 and other errors each get their own text.
- `useParksFilters` gains `saved` and `setSaved`. `setState` clears `saved`, so "All" leaves Saved.
- With `saved`, `ParksList` reads the favourite IDs through `useParksByIds` and shows no pagination.
- The greeting reads `useSession().data?.name` through `firstName`.
- `PhotoCard`, the shelf thumbnails and `ParkDetail` use the park's `imageAlt` for the photo `alt`.

## Order

1. Failing tests: `firstName`, `FavoritesApi` through the integration suite, heart, chip, greeting, alt, 429 and 404.
2. Implement until green.
3. Screenshots, PR.
