# Plan: filter Explore with chips and a sheet (#208)

1. `FilterChipRow` replaces `StateChip` in `pages/Parks.tsx`: quick toggles, removable chips, Clear all, Saved chip. In Saved mode it reads "Saved · N parks · Clear".
2. `useParksFilters` gains `leaveSaved`, which pushes the unfiltered Explore.
3. `ActionControls` becomes the grouped sheet body (Where, Type, Things to do, Scenery, Practical, Sort by) over the `useParkFilterOptions` response; `ParksSearch` hides itself in Saved mode and sets the sheet footer to "Show N parks".
4. Tests: happy path, one parametrized table, options-failure fallback.
5. Delete this plan in the last code commit.
