# Parks map first view

Issue #55. The parks map opens on the lower 48 states instead of the whole world.

## Change

- In `client/src/components/ParksMap.tsx`, fit the pins that lie inside a lower 48 box.
- When no pin lies inside the box, as with an `AK`, `HI`, `GU` or `AS` filter, fit every pin.
- Every pin still renders, and the padding and zoom cap stay as they are.

## Region

The fit covers the lower 48 only. Alaska's western parks reach about 166° W, and with Hawaii the span grows from about 59° to 100° of longitude. The lower 48 would then fill only about 58% of a phone's width.

## Tests

In `client/__tests__/ParksMap.integration.tsx`, through the maps mock:

- No filter, with Alaska, Hawaii, Guam and American Samoa pins: the first view and `fitBounds` get the lower 48 extent, and every marker renders.
- One territory or outside state at a time: the bounds are that region's pins.
