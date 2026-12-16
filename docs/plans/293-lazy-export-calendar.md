# Plan: load calendar export on demand (#293)

Goal: take `ics` and `yup` out of the main chunk and the precache.

1. Move `toIcs` and its helpers from `client/src/lib/exportTrip.ts` to `client/src/lib/exportIcs.ts`. `ExportMenu` still imports the GPX and URL helpers from `exportTrip.ts`, so only a separate module can split. Move the `toIcs` tests with it.
2. Write failing tests in `client/__tests__/ExportMenu.test.tsx`:
   - the calendar module is not loaded until "Add to calendar" is picked;
   - a failed load shows `Couldn't export offline. Connect once, then try again.`;
   - the downloaded `.ics` still equals `toIcs` output.
3. `ExportMenu` takes a `loadIcs` prop, defaulting to `() => import('../lib/exportIcs')`. A failed load sets a message in an `alert` paragraph.
4. `client/vite.config.ts`: add the chunk to `globIgnores` and a CacheFirst `runtimeCaching` rule. Add `exportChunk` to `CACHE_NAMES`, which `clearOfflineCaches` already iterates.
5. Measure `npm ci && npm run build` on main and on the branch. Check export in a production preview, online and offline.
6. Delete this plan in the last commit.
