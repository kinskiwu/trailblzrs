# Pagination end (#28)

## Goal

Next page is disabled on the last page and on an empty result. A URL page past the end is replaced with the last page.

## Steps

1. `ParksApi.getParks` sends `limit` as `PARKS_PAGE_SIZE` (6) and returns `{ parks, pageCount }`, with `pageCount` computed from the server's `total`.
2. `Pagination` takes a `pageCount` prop and disables Next when `page >= pageCount`.
3. `ParksList` reads `parks` and `pageCount` from the catalog query and passes `pageCount` to `Pagination`.
4. `ParksList` replaces a `page` past the last page with the last page, once the catalog query has settled. `useParksFilters().setPage` takes an optional `{ replace }`.
5. Update the `getParks` stubs in client tests to the new shape.

## Tests

- `Pagination.test.tsx`: Previous and Next enabled or disabled on the first, a middle, the last and an empty page.
- `ParksApi.test.ts`: `getParks` sends `limit` and returns `pageCount`.
- `Parks.integration.tsx`: `?q=yellow&page=5` with one result lands on `?q=yellow`.
