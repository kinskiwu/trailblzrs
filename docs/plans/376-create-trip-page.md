# Create a trip in one page (#376)

Step 3 of `docs/plans/357-trip-first-navigation.md`.

## Server

1. Validation accepts no parks and parks without a `visitDate`. `buildTripDetails` puts undated parks in one day with no date and fetches no forecast.
2. `PlanRequest` gets `keepOrder`. With it, `planTrip` calls `directions` in the given order instead of `optimize`.

## Client

1. The draft keeps only the picks, as park IDs. The plus button adds at once.
2. The tray's "Create trip" posts a trip and opens `/trips/:id/edit`. "New trip" posts a trip with no parks.
3. `EditTrip` holds the parks, "Leave on", the start point and the car line. One debounced effect plans when route inputs changed, then saves; other changes only save. Saves run one at a time and carry the last revision.
4. Itinerary's Edit opens the page. Name and Delete move to the page. The rename and replace sheets go.
5. Delete the Plan page, `/plan`, the visit date field and sheet, and the draft's edit mode.
