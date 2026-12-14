# Plan: one filter query path (#195)

Phase 3, PR 1 of `docs/design/2026-12-13-next-features.md`. No visible UI change.

## Order

1. Server tests first: `validateParkFilters` and `toParkMatch` tables, then the integration test for list, pins and options agreeing.
2. Server code: `parkVocabulary.ts`, `validation/parks.ts`, `parkMatch.ts`, `ParksService`, controller, `GET /api/parks/filters`, catalog fields and `INCOMPLETE_ROW`.
3. `ParksService` tests move to MongoMemoryServer; delete `fakeParkCollection`.
4. Client tests first: a `parkFilters` table and a query-key test for `state=AZ,UT` against `state=UT,AZ`.
5. Client code: `lib/parkFilters.ts`, `ParksApi`, `queries/parks.ts`, `useParksFilters`, call sites.
6. `docs/Trailblzrs-Api-Design.md` parks sections, then delete this plan.

## Decisions

- `entranceFeeMin` is the lowest fee above zero, or 0 when none is charged. NPS lists zero-cost group and education entries beside real fees, so a plain minimum marks about 26 fee-charging parks as free.
- `entranceFees` stores `{ title, cost }` only, because the NPS descriptions are long.
- Designation groups match by pattern on the NPS `designation` string. The 475 real strings from the NPS API all land in one of seven groups.
