# Trip card and radio names (#29)

## Steps

1. Test first: a RadioGroup test that each radio has its option value and its own label, and a Trips test that each card link is named "<title>, <relative day or dates>, <parks>".
2. RadioGroup: give each input `value` and an `id`, and tie its label with `htmlFor`.
3. TripCard: set the link's `aria-label` from the trip title, the relative day (or the date range for past trips), the park count and the vehicle when known.
4. Screenshots of Trips at 390 and 1280 px, before and after, under `docs/screenshots/29/`.
