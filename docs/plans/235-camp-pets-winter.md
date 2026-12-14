# Plan: filter by camping, dogs and winter (#235)

1. Vocabulary: `SNOW_ACTIVITIES`, `WINTER_MIN_ENTRIES`.
2. Validation: `camp=any|rv`, `pets=1`, `winter=1`; 400 names the allowed values.
3. Match and facets: `toParkMatch` clauses; facets `camp`, `pets`, `winter` each ignore their own clause.
4. Client: `ParkFilters` gains the three keys; `ParksApi` sends them; chip row and sheet Practical group.
5. Docs: parks sections of `docs/Trailblzrs-Api-Design.md`.
6. Screenshots under `docs/screenshots/235/`; delete this plan in the last code commit.
