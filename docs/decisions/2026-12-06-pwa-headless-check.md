# Decision: a headless Chrome check replaces the Lighthouse PWA audit

Date: 2026-12-06. Decided by: repo owner.

Plan Task 18 Step 6 asked for a Lighthouse PWA audit in Chrome. Lighthouse 12 removed its PWA category, so that audit no longer exists. Step 6 now verifies the built app with headless Chrome over the DevTools protocol: installability and manifest errors are empty, the service worker is active and controls the page, the trip responses are in the `trips` cache, and with the server stopped a reload of a trip opened earlier serves the itinerary with the offline note.

The owner's words, when asked whether to accept the headless Chrome check in place of the removed Lighthouse PWA audit and update the plan to match: "Yes, accept it".
