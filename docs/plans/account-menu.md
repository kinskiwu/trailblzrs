# Account menu plan (issue 358)

Overlaps `account-features.md` Tasks 2 and 3 (theme). Use the same names: `Theme`, `SessionUser.theme`, `AuthApi.updateTheme`, `applyTheme`.

## Steps

1. Server: add the `theme` user field (`system`, `light`, `dark`) with a test through `update-user` and `get-session`.
2. Client `AuthApi`: `updateName`, `updateTheme`, `changePassword` (`revokeOtherSessions: true`), each with a unit test.
3. `applyTheme(theme)`: sets `data-theme` on `<html>` and both `theme-color` metas. `AuthGate` applies it from the session.
4. Tokens: dark overrides apply under `[data-theme='dark']` and under the media query unless `[data-theme='light']`.
5. `AccountSheet`: name with Edit, Appearance, Change password sub-view, Sign out. Each action updates the `['session']` query data.
6. Place `AccountSheet` in the header of Explore (list and map), Plan, Trips, Itinerary and NotFound. Remove nothing else.
7. Screenshots at 390 and 1280 px, light and dark, before and after.

## Checks

- Avatar present on each page, absent signed out.
- Rename, theme switch, password mismatch, wrong current password, sign out.
- `npm run lint`, then `npm test` and `npm run typecheck` in `client/` and `server/`.
