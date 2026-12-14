# Plan: catalog sync owns enrichment and campgrounds (#207)

Phase 3, PR 3 of `docs/design/2026-12-13-next-features.md`. Server only.

## Order

1. Tests first: a reducer and paging table, a happy-path `syncCatalog` into MongoMemoryServer, and a fail-closed test.
2. `npsPages.ts`, `parkEnrichment.ts` and the thresholds in `parkVocabulary.ts`.
3. `ParksCatalog` pages `/parks` and returns the `parkCode` to `parkId` map; `isStale` replaces `syncIfStale`.
4. `campgroundModel.ts`, the new `Park` fields, `CatalogEnrichment`, `syncCatalog`.
5. `index.ts` runs `syncCatalog` when stale and loses the timer; `scripts/syncCatalog.ts` and the `catalog:sync` script.
6. Delete this plan.

## NPS fields

Checked against live responses, using NPS's public demo key:

- `/campgrounds`: `id`, `parkCode`, `name`, `latitude`, `longitude`, `reservationUrl`, `campsites.*`, `amenities.*` and `accessibility.rvAllowed`. Numbers arrive as strings.
- `/thingstodo`: `relatedParks[].parkCode`, `arePetsPermitted` and `season`. One entry can relate to several parks.
- Each response carries string `total`, `limit` and `start`; a `limit` of 500 works for both.

## Decisions

- A campground is RV-capable when `rvAllowed` is `1` or it has RV-only sites.
- `winter` stores the share of a park's entries open in winter, and the entry count. Entries with no season count against the share.
- `isStale` replaces `syncIfStale`, because `index.ts` now decides and then runs `syncCatalog`.
