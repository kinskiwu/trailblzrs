# Cat crew animations plan

**Goal:** Show the eight approved cat animations on the 404, error, offline, empty and map-failure screens (#435).

**Approach:** Each cat is an SVG with its own CSS keyframes, so it animates inside a plain `<img>`. A `<picture>` swaps in the still SVG under `prefers-reduced-motion: reduce`. Only `transform` and `opacity` animate.

## Steps

1. Copy the 16 SVGs (8 animated, 8 still) into `client/src/assets/cats/`.
2. Add `CatArt`, which renders one cat as a decorative `<picture>` at a given pixel size and marks it with `data-cat`.
3. `EmptyState` takes an optional `art` prop in place of the van and shows it in every size.
4. `ErrorNotice` picks the cat by failure kind: offline is `asleep`, server is `fixing`, unknown is `unplugged`.
5. `MapUnavailable` in `MapCanvas.tsx` shows `pin`.
6. Pass `art` at each site: `NotFound` gets `lost`, `TripList` gets `driver`, `SavedParksNotice` gets `hug` and the `ParksList` no-match states get `search`.
7. Delete `EmptyStateArt`, its CSS, its test and `empty-state-van.png`. Update `docs/design/voice-and-states.md` to name the cats.

## Tests

- `EmptyState`: a given `art` renders that cat with empty alt text and a reduced-motion still source.
- `ErrorNotice`: each failure kind shows its cat.
- `MapCanvas`: the unavailable state shows `pin`.

## Done

`npm run lint` at the root, plus `npm test`, `npm run typecheck` and `npx vite build` in `client/`, all pass. Before and after screenshots at 390 and 1280 px, light and dark, go under `docs/screenshots/435/`. The PR that finishes this work deletes this plan.
