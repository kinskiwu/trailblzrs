# Decision: six sketch elements have no data source and change

Date: 2026-12-06. Decided by: repo owner.

The approved sketch (`docs/design/ui-sketch.html`) shows six things the plan has no data for (issue #33). The owner's words on all six: "Approve all six" (https://github.com/kinskiwu/Trailblzrs/issues/33#issuecomment-7465081340).

1. "Sunny this week" chip: dropped from the sketch and Task 20. No task produces forecasts for a list of parks, so Explore shows no weather.
2. Tray photos for picked parks: kept. The tray reads the picked parks through `useParksByIds` (Task 12), so a park picked on another page or filter still has its photo.
3. Map and "Near me": the map stays as Task 23 built it. "Near me" is dropped, so there is no `distance.ts`, no `sortByDistance` and no Nearest sort. Sort stays Name and Most activities.
4. Heart on the hero card: dropped. Favourites would need storage.
5. Trip names and car pill: My trips shows each trip's date range instead of a name. The car pill uses the vehicle stored on the trip.
6. "Where to, Alex?": becomes "Where to?". There are no accounts, so there is no name.

The plan's Task 20 section, the design spec and the sketch carry the same changes.

Two follow-on calls by the builder, open to the owner's change: the itinerary title is also the date range, since it has no name either, and Explore's second shelf is titled "More parks" because "Near your route" would need the distance the owner dropped.

## Map peek card

The sketch's peek card also shows weather, alerts and drive time from the previous stop. The owner decided the card gets the alert count: "Add alert count". It shows "2 alerts" (or "1 alert") and nothing when the park has no alerts, read through `useParkAlerts`.

Weather stays out of the peek card because Explore weather was dropped by the six decisions above. Drive time stays out because it has no origin without "Near me". The card shows photo, name, state, alert count and the add button.

## Plan screen gas tile

The sketch's third spec tile reads "Gas · US avg". The Plan screen's tile reads "Gas price", because the value is editable. The owner accepted this: "Accept Gas price".
