# Shared map fit padding (#48)

## Change

- `client/src/lib/fitPadding.ts`: `fitPaddingFor(padding, maxVerticalShare, containerHeight)` scales the top and bottom padding so together they take at most `maxVerticalShare` of the height. Left and right stay as given.
- `client/src/components/ParksMap.tsx` and `client/src/components/TripMap.tsx` drop their own copies and call it with their current constants.

## Tests

- `client/__tests__/fitPadding.test.ts`: padding stays as given on a tall map, and shrinks top and bottom on short maps.
- The existing `ParksMap` and `TripMap` tests pass unchanged.

## Screenshots

None: the refactor has no visible change.
