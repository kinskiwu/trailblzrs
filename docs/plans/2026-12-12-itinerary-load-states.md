# Itinerary load states (#20, QA #18)

## Goal

Every itinerary state below 1024 px offers a way back to Trips, and load failures read as plain messages.

## Steps

1. In `client/__tests__/Trips.integration.tsx`, change the itinerary failure tests first:
   - a 404 says "This trip doesn't exist or isn't shared with you." with a "Back to Trips" link to `/trips`, and no raw error text;
   - a 500 says "Couldn't load this trip." and its "Try again" button refetches the trip;
   - the offline and loading states show the "Back to Trips" link.
2. In `client/src/pages/Itinerary.tsx`, render every early state through one notice with the message, an optional retry and the back link. Match a 404 by shape, like `isUnauthorized`.
3. Style the notice in `Itinerary.module.css`.

`TabBar.tsx` stays unchanged: the back link is the way out on phones.
