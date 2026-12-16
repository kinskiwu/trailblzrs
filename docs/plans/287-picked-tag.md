# Picked tag (#287)

1. Test first: `PickedTag` shows the paw, `Jun 14` and hidden "Visiting June 14, 2027"; date formats table; list cards show each pick's own date.
2. Add `shortVisitDate` and `longVisitDate` beside `formatVisitDate` in `client/src/lib/visitDate.ts`.
3. Add `PickedTag` with `--pick` on `--on-pick`, no ring, reusing `IconPaw`.
4. Place it at the top left of the featured card photo and the shelf card photo; `useParkToggle` gives each pick's date.
5. Measure precache and main JS gzip before and after, take screenshots, delete this plan.
