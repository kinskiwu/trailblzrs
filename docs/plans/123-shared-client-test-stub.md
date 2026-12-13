# Shared client test stub (#123)

1. Add `client/__tests__/support/stubApis.ts` exporting `stubApis(overrides)` and `newQueryClient()`.
2. Test the helper first: overrides replace one method, and the rest stay stubbed.
3. Move each test file that builds `Apis` or a `QueryClient` onto the helper.
4. Delete `client/__tests__/support/unusedApis.ts`.
5. Delete this plan in the last commit.
