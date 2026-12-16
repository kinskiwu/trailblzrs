# Empty states and missing pages (#306)

1. Test first: `EmptyState` shows the van, body and button by size; the 404 page shows the approved heading, takes the heading focus and keeps its document title; the 410 restore failure sits on its own line.
2. Add `EmptyState` (`full`, `compact`, `inline`) with CSS Modules and role tokens only.
3. Use it for E1 to E9, the 404 page (N1) and the trip 404 and 410 notices (N2 to N4). `SavedParksNotice` and the Itinerary `LoadNotice` go away.
4. Update the assertions that quote the old strings.
5. Measure precache, main JS gzip and CSS gzip before and after, take screenshots, delete this plan.
