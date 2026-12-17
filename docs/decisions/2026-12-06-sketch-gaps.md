# Decision: six sketch elements have no data source and change

Date: 2026-12-06. Decided by: repo owner.

The approved UI sketch showed six things the app has no data for. The owner's words on all six: "Approve all six".

1. "Sunny this week" chip: dropped from the sketch and the Explore screen. No task produces forecasts for a list of parks, so Explore shows no weather.
2. Tray photos for picked parks: kept. The tray reads the picked parks through `useParksByIds`, so a park picked on another page or filter still has its photo.
3. Map and "Near me": the map stays as built. "Near me" is dropped, so there is no `distance.ts`, no `sortByDistance` and no Nearest sort. Sort stays Name and Most activities.
4. Heart on the hero card: dropped. Favourites would need storage.
5. Trip names and car pill: My trips shows each trip's date range instead of a name. The car pill uses the vehicle stored on the trip.
6. "Where to, Alex?": becomes "Where to?". There are no accounts, so there is no name.

The sketch carries the same changes.

Two follow-on calls by the builder, open to the owner's change: the itinerary title is also the date range, since it has no name either, and Explore's second shelf is titled "More parks" because "Near your route" would need the distance the owner dropped.

## Map peek card

The sketch's peek card also shows weather, alerts and drive time from the previous stop. The owner decided the card gets the alert count: "Add alert count". It shows "2 alerts" (or "1 alert") and nothing when the park has no alerts, read through `useParkAlerts`.

Weather stays out of the peek card because Explore weather was dropped by the six decisions above. Drive time stays out because it has no origin without "Near me". The card shows photo, name, state, alert count and the add button.

## Plan screen gas tile

The sketch's third spec tile reads "Gas · US avg". The Plan screen's tile reads "Gas price", because the value is editable. The owner accepted this: "Accept Gas price".

## Amendments

- 2026-12-13: the owner accepted the next-features design's recommendations, in their words "Accept all five". The tab bar has three tabs instead of the sketch's four, because the map becomes a view of Explore. The map peek card adds park details and a heart, so item 4's dropped heart returns on that card.
- 2026-12-08: family accounts replace item 6. Explore greets a signed-in user with "Where to, <name>?" and falls back to "Where to?". See `docs/decisions/2026-12-06-family-accounts.md`.
- 2026-12-13: trips have names, which replaces item 5. A trip shows its name, or its date range when it has none (`client/src/lib/tripLabel.ts`).
- 2026-12-17: `docs/decisions/2026-12-17-trip-first-navigation.md` replaces the tab set.
