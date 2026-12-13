# Name files after their exports (#154)

1. `git mv` the three model files to `*Model.ts`; update every import.
2. `git mv` `tripPlanner.ts`, `dayPlanner.ts` and `tripBuilder.ts` to `planTrip.ts`, `planDays.ts` and `buildTripDetails.ts`, and the two test files to match; update imports.
3. `git mv` `userCommands.ts` and `tripOwnerAssignment.ts` into `server/src/commands/`; fix their relative imports and the scripts and tests that import them.
4. `git mv` `config/dbConfig.ts` to `connectDb.ts`; update `index.ts`.
5. `git mv` `visitOrder.ts` to `client/src/lib/`; update its three importers.
6. Update `README.md` paths.
7. Run lint, typecheck and tests in `client/` and `server/`.
8. Delete this plan in the last commit.
