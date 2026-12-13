# Decision: keep the layered architecture and fix it in place

Date: 2026-12-13. Decided by: repo owner.

Before the next features, a senior and a staff engineer reviewed whether the architecture should change so it scales. They found the current design fit to build on. The owner chose to keep it, in the words "if the current you know simple design is good just keep it as is".

## What stays

- **Client:** TanStack Query hooks over API classes behind `ApiProvider`, URL search params for list state, and one `TripDraftProvider`.
- **Client folders:** type-based, as today: `api/`, `queries/`, `components/`, `pages/`, `lib/`.
- **Server:** hand-wired constructor injection, with `server/src/buildRouters.ts` building the request path and `server/src/index.ts` handling startup.
- **Server layers:** routers, controllers and services, where services take narrow `Pick<typeof Model, …>` types.
- **Validation and errors:** hand-written request validation, and one error map in `toApiError`.
- **Types and tests:** separate client and server type files, and Jest for both apps.

## Rejected

- **A plugin architecture.** The app has no third-party extensions to load, so plugin seams would add indirection with no user.
- **A DI container** such as Awilix, tsyringe or InversifyJS. Wiring mistakes would surface at run time instead of compile time.
- **A client store** such as Zustand. One provider with a reducer covers the trip draft without a dependency.
- **Feature folders.** Moving about 100 files buys nothing at this size.
- **A repository layer.** Services already reach models only through narrow `Pick` types.
- **A schema library** such as Zod. It adds a dependency, and the hand-written validators are tested.
- **A shared types package.** It would change the server's build layout for one proven drift.

## What changes

Four fixes land before the next features, because each feature would otherwise copy or multiply the problem:

1. **One shared `stubApis(overrides)` helper for client tests.** Today a new API method breaks 12 test files.
2. **No catch, log and rethrow blocks in server services.** They hide typed errors as 500s and log each failure twice.
3. **Dead code removed, and `ParksApi` narrowed to `get`.**
4. **The trip draft reshaped into one reducer with named events.** Today a reset sets 10 fields by hand.

Smaller fixes, such as one query-key object for trips, land inside the feature that touches the same files.

## Naming and placement

Two rules hold for every new or renamed file:

- A file is named after what it exports, such as `planTrip.ts` for `planTrip`.
- A file lives in the folder for its kind: route targets in `pages/`, pure functions in `lib/`, and I/O on the server in `services/`.

Automated checks for these rules land in their own change.
