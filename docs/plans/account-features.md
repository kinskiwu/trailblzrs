# Account Features Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a theme preference, invite-only sign-up, a profile page and per-trip sharing, in five PRs.

**Architecture:** better-auth carries the user fields (`theme`), the email change and the sign-up guard. A `databaseHooks.user.create.before` hook asks an injected `SignUpGate` whether to admit each request-driven sign-up. Invites, members and shares are ordinary layered Express code: model, service, controller, router factory. The client adds API classes, TanStack Query hooks and pages in the existing pattern.

**Tech Stack:** better-auth 1.7.30 with `@better-auth/mongo-adapter`, Express 5, Mongoose, Jest (ts-jest ESM on the server, babel-jest and jsdom on the client), supertest, mongodb-memory-server, React, TanStack Query, react-router.

**Spec:** `docs/superpowers/specs/2026-12-16-account-features-design.md`

## Global Constraints

- No data in localStorage, sessionStorage or IndexedDB. Every preference lives in MongoDB.
- No email sending. No new Google Maps calls.
- Services, controllers and auth options take every dependency as an argument, with no defaults. Only `server/src/index.ts` and `server/scripts/` build real ones.
- Client server data goes through `client/src/api/` classes and `client/src/queries/` hooks. Page state lives in URL search params.
- Sharing grants read access only. Only the owner sets `sharedWith`.
- Invites last 7 days (`INVITE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000`) and work once.
- Theme values are exactly `system`, `light`, `dark`; the default is `system`.
- The first user is admitted without an invite only when the deployment has no users and their email equals `OWNER_EMAIL`.
- Commits are lowercase conventional commits. PRs are drafts with the template filled in. Client UI PRs commit 390 px and 1280 px before and after screenshots under `docs/screenshots/<issue>/`.
- PR 5 deletes this plan.
- Done means `npm run lint` at the root, plus `npm test` and `npm run typecheck` in `client/` and `server/`, all pass.

## Review Focus

1. Two people sign up with the same invite at once. Exactly one account is created. Pinned in Task 5.
2. A sign-up with a valid invite fails because the email is taken. The invite stays usable. Pinned in Task 5.
3. A shared trip is deleted. It disappears from "Shared with me" for everyone. Pinned in Task 10.
4. An owner shares with their own ID, a duplicate or an unknown ID. The stored list holds only other existing members, once each. Pinned in Task 10.
5. A changed email is already taken. better-auth answers success without changing it (`api/routes/update-user.mjs`), so the page must say the email can't be used. Pinned in Task 9.

---

## PR 1: Decision record

### Task 1: Record the account decisions

**Files:**
- Create: `docs/decisions/2026-12-16-account-features.md`
- Modify: `docs/decisions/2026-12-06-family-accounts.md` (one line at the top pointing to the new record)

- [ ] **Step 1: Write the record** in the style of `2026-12-06-family-accounts.md`: date, "Decided by: repo owner", one bullet each for invites, first user, sharing, profile, theme and avatar. Quote the owner's words: "A few households", "A sounds good" (per-trip sharing), "Approve all five" (the defaults).
- [ ] **Step 2: Add the pointer** to the old record: "Sign-up and the My trips scope are superseded in part by `2026-12-16-account-features.md`."
- [ ] **Step 3: Commit** `docs: record the account features decisions`. This PR is docs-only.

## PR 2: Theme preference

### Task 2: Server theme field

Done in [PR 360](https://github.com/kinskiwu/trailblzrs/pull/360).

**Files:**
- Modify: `server/src/auth.ts`
- Test: `server/__tests__/auth.integration.ts`

**Interfaces:**
- Produces: the better-auth user has `theme: 'system' | 'light' | 'dark'`, returned by `GET /api/auth/get-session` and set by `POST /api/auth/update-user`.

- [x] **Step 1: Write the failing tests** in `auth.integration.ts`, reusing its signed-in cookie:

```ts
it('stores the theme on the account', async () => {
  await request(server).post('/api/auth/update-user').set('Cookie', cookie).send({ theme: 'dark' }).expect(200);
  const { body } = await request(server).get('/api/auth/get-session').set('Cookie', cookie);
  expect(body.user.theme).toBe('dark');
});

it('rejects a theme outside the three values', async () => {
  const res = await request(server).post('/api/auth/update-user').set('Cookie', cookie).send({ theme: 'purple' });
  expect(res.status).toBe(400);
});
```

- [x] **Step 2: Run** `npm test -- auth.integration` in `server/`. Expected: both FAIL.
- [x] **Step 3: Implement** `user.additionalFields.theme` in `createAuth`: `{ type: ['system', 'light', 'dark'], defaultValue: 'system', required: false, input: true }`. If the literal-array type does not reject `purple` in 1.7.30, add `validator: { input: z.enum([...]) }` (`@better-auth/core/dist/db/type.d.mts:94`).
- [x] **Step 4: Run** the same command. Expected: PASS.
- [x] **Step 5: Commit** `feat: store a theme preference per account`.

### Task 3: Client theme toggle

Done in [PR 360](https://github.com/kinskiwu/trailblzrs/pull/360). The favicons stay on the OS colour scheme, and the toggle lives in the account sheet that PR 360 adds to every page.

**Files:**
- Create: `client/src/lib/applyTheme.ts`
- Modify: `client/src/api/AuthApi.ts`, `client/src/queries/auth.ts`, `client/src/components/AccountSheet.tsx`, `client/src/components/AuthGate.tsx`, `client/src/styles/tokens.css`
- Test: `client/__tests__/applyTheme.test.ts`, `client/__tests__/AccountSheet.test.tsx`, `client/__tests__/support/stubApis.ts`

**Interfaces:**
- Produces: `type Theme = 'system' | 'light' | 'dark'` and `SessionUser.theme: Theme` in `AuthApi.ts`; `AuthApi.updateTheme(theme: Theme): Promise<void>`; `useUpdateTheme()` in `queries/auth.ts`; `applyTheme(theme: Theme, doc: Document = document): void`.

- [x] **Step 1: Write the failing tests.**
  - `applyTheme.test.ts`, parametrized over the three values:
    - `dark` sets `data-theme="dark"` on `<html>` and both `theme-color` metas to `#0b1020`.
    - `light` sets `data-theme="light"` and both metas to `#f4f6fa`.
    - `system` removes `data-theme` and restores each meta to its own colour.
  - `AccountSheet.test.tsx`: choosing "Dark" in the Theme radio group calls `auth.updateTheme('dark')` and leaves `document.documentElement.dataset.theme === 'dark'`.
- [x] **Step 2: Run** `npm test -- applyTheme AccountSheet` in `client/`. Expected: FAIL.
- [x] **Step 3: Implement.**
  - `toSessionUser` maps `theme ?? 'system'`. `updateTheme` posts `{ theme }` to `/api/auth/update-user`.
  - `useUpdateTheme` sets `SESSION_KEY` data on success, because the session query never refetches.
  - `AuthGate` calls `applyTheme(user.theme)` in an effect while signed in, and `applyTheme('system')` when signed out.
  - `tokens.css` gives the dark overrides two selectors with identical declarations: `:root[data-theme='dark']`, and `:root:not([data-theme='light'])` inside the existing media query. Check `client/__tests__/tokens.test.ts` still passes.
  - `AccountSheet` gains a Theme radio group: System, Light, Dark.
  - Add `updateTheme` to both places in `stubApis.ts`.
- [x] **Step 4: Run** `npm test` and `npm run typecheck` in `client/`. Expected: PASS.
- [x] **Step 5: Capture screenshots, then commit** `feat: add a theme toggle to the account sheet`.

## PR 3: Invites and first-user sign-up

### Task 4: Invite model and service

**Files:**
- Create: `server/src/models/inviteModel.ts`, `server/src/services/invitesService.ts`
- Modify: `server/__tests__/support/stubs.ts`
- Test: `server/__tests__/invitesService.test.ts`

**Interfaces:**
- Produces:
  - `Invite` model with fields `token` (unique), `createdBy` (indexed), `expiresAt` (TTL, `expireAfterSeconds: 0`), `usedBy` and `usedAt`.
  - `interface InviteSummary { token: string; expiresAt: string }`.
  - `class InvitesService` with constructor `(inviteModel: Pick<typeof Invite, 'create' | 'find' | 'findOneAndUpdate' | 'deleteOne' | 'exists'>, now: () => number, newToken: () => string)`. Methods:
    - `createInvite(createdBy: string): Promise<InviteSummary>`
    - `listPending(createdBy: string): Promise<InviteSummary[]>`
    - `cancel(createdBy: string, token: string): Promise<boolean>`
    - `isUsable(token: string): Promise<boolean>`
    - `claim(token: string, email: string): Promise<boolean>`

- [ ] **Step 1: Write the failing tests** with a `stubInviteModel()` in the shape of `stubTripModel()`:
  - `createInvite` stores `expiresAt = NOW + INVITE_LIFETIME_MS` and the injected token.
  - `listPending` filters `{ createdBy, usedAt: null, expiresAt: { $gt: new Date(NOW) } }`.
  - Parametrized `claim` cases. `findOneAndUpdate` gets the same filter plus `token`, and the result maps found to `true` and null to `false`.
  - `cancel` only deletes unused invites the member created.
- [ ] **Step 2: Run** `npm test -- invitesService` in `server/`. Expected: FAIL.
- [ ] **Step 3: Implement.** `index.ts` will pass `() => randomBytes(24).toString('base64url')` as `newToken`.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat: add the invite model and service`.

### Task 5: Sign-up gate

**Files:**
- Create: `server/src/signUpGate.ts`
- Modify: `server/src/auth.ts`, `server/scripts/runUserCommand.ts`, `server/__tests__/auth.integration.ts`
- Test: `server/__tests__/signUpGate.test.ts`, `server/__tests__/auth.integration.ts`

**Interfaces:**
- Consumes: `InvitesService.claim` (Task 4).
- Produces:
  - `INVITE_HEADER = 'x-invite-token'`.
  - `interface SignUpGate { admit(email: string, inviteToken: string | undefined): Promise<boolean> }`.
  - `createSignUpGate(deps: { invites: Pick<InvitesService, 'claim'>; userCount: () => Promise<number>; ownerEmail: string | undefined }): SignUpGate`.
  - `closedSignUpGate: SignUpGate`, which admits nobody, for the CLI scripts.
  - `AuthOptions.signUpGate: SignUpGate`.

- [ ] **Step 1: Write the failing unit test**, a table over `admit`:
  - valid token → `claim` result;
  - no token, owner email, zero users → `true`;
  - no token, owner email, one user → `false`;
  - no token, other email, zero users → `false`;
  - no token, `ownerEmail` unset → `false`.
- [ ] **Step 2: Write the failing integration tests** in `auth.integration.ts`, with a real `InvitesService` on the memory server:
  - sign-up without the header → 4xx, and no user is created;
  - sign-up with a valid header → 200, and the invite shows `usedAt`;
  - two parallel sign-ups with one token → one 200 and one 4xx;
  - a valid token with a taken email → 4xx, then a sign-up with a new email and the same token succeeds;
  - the existing `addUser` in `beforeAll` still creates a user, which covers the no-request path.
- [ ] **Step 3: Run** `npm test -- signUpGate auth.integration`. Expected: FAIL.
- [ ] **Step 4: Implement.**
  - In `createAuth`, set `emailAndPassword.disableSignUp: false`.
  - Add `databaseHooks.user.create.before: async (user, ctx) => { ... }`:
    - It returns at once when `ctx` is undefined. That is the CLI path; `with-hooks.mjs` passes `tryGetCurrentAuthEndpointContext()`.
    - Otherwise it calls `signUpGate.admit(user.email, ctx.headers?.get(INVITE_HEADER) ?? undefined)`.
    - On `false` it throws `new APIError('FORBIDDEN', { message: 'An invite is required' })`.
  - This hook is the single guard. It covers `/sign-up/email` and every other creation path, so no separate `hooks.before` is needed.
  - The token is claimed in `create.before`, which runs after better-auth's taken-email check. So a taken email leaves the token unclaimed.
  - `runUserCommand` passes `closedSignUpGate`.
- [ ] **Step 5: Run** the same command. Expected: PASS.
- [ ] **Step 6: Commit** `feat: admit sign-ups only through an invite`.

### Task 6: Invite and join endpoints, config

**Files:**
- Create: `server/src/controllers/invitesController.ts`, `server/src/routes/invitesRouter.ts`, `server/src/routes/joinRouter.ts`
- Modify: `server/src/app.ts`, `server/src/buildRouters.ts`, `server/src/index.ts`, `server/src/config/loadConfig.ts`, `server/env.example`, `docs/setup.md` (Environment table, and the Accounts text at line 73), `server/__tests__/support/buildTestApp.ts`, `server/__tests__/buildRouters.test.ts`, `server/__tests__/loadConfig.test.ts`
- Test: `server/__tests__/invites.integration.ts`

**Interfaces:**
- Consumes: `InvitesService` (Task 4) and `createSignUpGate` (Task 5).
- Produces these routes:
  - `POST /api/invites` → 201 `{ token, expiresAt }`
  - `GET /api/invites` → `{ invites: InviteSummary[] }`
  - `DELETE /api/invites/:token` → 204, or 404
  - `GET /api/join` (public) → `{ firstUserOpen: boolean }`
  - `GET /api/join/:token` (public) → `{ usable: boolean }`
- Also produces `AppRouters.invites`, `AppRouters.join`, and `Config.ownerEmail?: string`.

- [ ] **Step 1: Write the failing tests** in `invites.integration.ts`, with supertest and `fakeInvitesService()`:
  - create, list and cancel go through the signed-in user's ID;
  - `DELETE` on another member's token returns 404;
  - `/api/join/:token` answers without a session;
  - `/api/join` reports `firstUserOpen` only when `ownerEmail` is set and the user count is 0.
  - `loadConfig` maps `OWNER_EMAIL=' Ana@Example.com '` to `'ana@example.com'`.
- [ ] **Step 2: Run** `npm test -- invites.integration loadConfig buildRouters`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Mount `join` before `app.use('/api', requireSession(auth))` and `invites` after it.
  - `index.ts` builds one `InvitesService` and the gate. `userCount` is `() => db.collection('user').countDocuments({}, { limit: 1 })`.
  - Add `OWNER_EMAIL` to `env.example` and `docs/setup.md`, and replace the "sign-in only" text there.
  - If `render.yaml` exists on `main` by then, add `OWNER_EMAIL` with `sync: false`.
- [ ] **Step 4: Run** `npm test` and `npm run typecheck` in `server/`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: add invite and join endpoints`.

### Task 7: Client invites and join page

**Files:**
- Create: `client/src/api/InvitesApi.ts`, `client/src/queries/invites.ts`, `client/src/pages/Join.tsx`
- Modify: `client/src/lib/shareTrip.ts`, `client/src/api/AuthApi.ts`, `client/src/api/ApiProvider.tsx`, `client/src/main.tsx`, `client/src/components/AuthGate.tsx`, `client/src/components/SignInForm.tsx`, `client/src/components/landing/SignInPanel.tsx`, `client/src/components/AccountSheet.tsx`, `client/src/App.tsx`, `client/__tests__/support/stubApis.ts`
- Test: `client/__tests__/Join.integration.tsx`, `client/__tests__/AccountSheet.test.tsx`, `client/__tests__/shareTrip.test.ts`

**Interfaces:**
- Consumes: the Task 6 routes and `INVITE_HEADER`.
- Produces:
  - `InvitesApi` with `createInvite(): Promise<InviteSummary>`, `listPending(): Promise<InviteSummary[]>`, `cancel(token: string): Promise<void>`, `checkToken(token: string): Promise<boolean>` and `firstUserOpen(): Promise<boolean>`.
  - `AuthApi.signUp(input: { name: string; email: string; password: string }, inviteToken?: string): Promise<SessionUser>`.
  - `shareLink(url: string, title: string, target?: ShareTarget): Promise<ShareResult | undefined>`. `shareTrip` calls it.
  - `inviteKeys = { pending: () => ['invites'] }`.

- [ ] **Step 1: Write the failing tests.**
  - `Join.integration.tsx`, signed out at `/join/abc`:
    - a usable token shows the form;
    - submitting calls `auth.signUp(..., 'abc')` and lands on `/trips`;
    - an unusable token shows "This invite has expired or was already used." with no form;
    - at `/join` with `firstUserOpen` true, the form submits with no token.
  - `AccountSheet.test.tsx`: "Invite someone" calls `invites.createInvite`, then shares `${origin}/join/<token>`. A pending invite's Cancel calls `invites.cancel(token)`.
  - `shareTrip.test.ts` keeps passing against `shareLink`.
- [ ] **Step 2: Run** `npm test -- Join AccountSheet shareTrip`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Signed out on a `/join` path, `AuthGate` renders `Join` instead of `Landing`.
  - Signed in on a `/join` path, `App` shows "You're already signed in" with a link to `/trips`.
  - `SignInPanel` shows "Set up this deployment" (to `/join`) only when `firstUserOpen()` is true.
  - After sign-up, set `SESSION_KEY` data.
- [ ] **Step 4: Run** `npm test` and `npm run typecheck` in `client/`. Expected: PASS.
- [ ] **Step 5: Capture screenshots, then commit** `feat: invite people and join from a link`.

## PR 4: Profile

### Task 8: Server name and email changes

**Files:**
- Modify: `server/src/auth.ts`, `server/src/services/tripsService.ts`, `server/src/index.ts`, `server/scripts/runUserCommand.ts`, `server/__tests__/support/stubs.ts`
- Test: `server/__tests__/auth.integration.ts`, `server/__tests__/tripsService.test.ts`

**Interfaces:**
- Produces:
  - `TripsService.renameOwner(ownerId: string, ownerName: string): Promise<void>`.
  - `AuthOptions.onUserRenamed: (userId: string, name: string) => Promise<void>`. `runUserCommand` passes a no-op.
  - `POST /api/auth/change-email` requires the current password.

- [ ] **Step 1: Write the failing tests.**
  - `tripsService.test.ts`: `renameOwner('u1', 'Ana Li')` calls `updateMany({ ownerId: 'u1' }, { $set: { ownerName: 'Ana Li' } })`.
  - `auth.integration.ts`:
    - `update-user { name }` calls the injected `onUserRenamed` with the user ID and new name;
    - `update-user { theme }` alone does not call it;
    - `change-email` with the right password changes the email;
    - `change-email` with a wrong or missing password returns 4xx and leaves the email unchanged.
- [ ] **Step 2: Run** `npm test -- tripsService auth.integration`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Set `user.changeEmail: { enabled: true, updateEmailWithoutVerification: true }`.
  - Add a `hooks.before` on `/change-email` that verifies the password the client sends. Use the same check as `/verify-password` (`api/routes/password.mjs:173`). The builder picks how the password travels, and confirms it never reaches a log.
  - `databaseHooks.user.update.after` calls `onUserRenamed` when the update carries `name`.
  - `index.ts` passes `tripsService.renameOwner`. Add `updateMany` to `stubTripModel` and to the `TripsService` model `Pick`.
- [ ] **Step 4: Run** `npm test` and `npm run typecheck` in `server/`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: let people change their name and email`.

### Task 9: Account page and initials avatar

**Files:**
- Create: `client/src/lib/avatar.ts`, `client/src/components/Avatar.tsx`, `client/src/pages/Account.tsx`
- Modify: `client/src/api/AuthApi.ts`, `client/src/queries/auth.ts`, `client/src/components/AccountSheet.tsx`, `client/src/App.tsx`, `client/__tests__/support/stubApis.ts`
- Test: `client/__tests__/avatar.test.ts`, `client/__tests__/Account.integration.tsx`

**Interfaces:**
- Produces:
  - `SessionUser.email: string`.
  - `AuthApi.updateName(name: string): Promise<void>` and `AuthApi.changeEmail(newEmail: string, currentPassword: string): Promise<void>`.
  - `initialsOf(name: string): string` and `avatarColourFor(userId: string): string`.
  - `<Avatar name userId />`.
  - The `/account` route.

- [ ] **Step 1: Write the failing tests.**
  - `avatar.test.ts`:
    - `initialsOf` maps `'Ana Wu'` to `'AW'`, `'cher'` to `'C'`, `'  ana  maria  wu '` to `'AW'` and `''` to `'?'`;
    - `avatarColourFor` is stable for one ID and always returns a member of `AVATAR_COLOURS`.
  - `Account.integration.tsx`:
    - saving a name calls `auth.updateName` and the header shows the new name;
    - an email change sends the password;
    - when the refetched session still has the old email, the page shows "That email can't be used.".
- [ ] **Step 2: Run** `npm test -- avatar Account`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `AVATAR_COLOURS` lists palette C token names that pass 4.5:1 against white initials.
  - `AccountSheet` replaces its initial-letter button with `<Avatar>` and links to `/account`.
  - After a name or email change, refetch `SESSION_KEY` and invalidate `tripKeys.all`.
- [ ] **Step 4: Run** `npm test` and `npm run typecheck` in `client/`. Expected: PASS.
- [ ] **Step 5: Capture screenshots, then commit** `feat: add the account page and initials avatar`.

## PR 5: Sharing

### Task 10: Server shares and member directory

**Files:**
- Create: `server/src/services/membersService.ts`, `server/src/controllers/membersController.ts`, `server/src/routes/membersRouter.ts`
- Modify: `server/src/models/tripModel.ts`, `server/src/services/tripsService.ts`, `server/src/controllers/tripsController.ts`, `server/src/routes/tripsRouter.ts`, `server/src/types.ts`, `server/src/app.ts`, `server/src/buildRouters.ts`, `server/src/index.ts`, `server/__tests__/support/stubs.ts`, `server/__tests__/support/buildTestApp.ts`, `server/__tests__/buildRouters.test.ts`
- Test: `server/__tests__/tripsService.test.ts`, `server/__tests__/membersService.test.ts`, `server/__tests__/trips.integration.ts`

**Interfaces:**
- Produces:
  - Trip `sharedWith: string[]`, indexed.
  - `TripsService.shareTrip(owner: SessionUser, tripId: string, userIds: string[]): Promise<string[]>`.
  - `TripsService.listSharedWith(viewerId: string, limit: number): Promise<TripSummary[]>`.
  - `TripSummary.ownerName?: string`, and `TripView.sharedWith?: string[]` for the owner only.
  - `interface Member { userId: string; name: string }`.
  - `class MembersService(users: Pick<Collection, 'find'>)` with `listMembers(excludeUserId: string): Promise<Member[]>` and `existingIds(ids: string[]): Promise<string[]>`.
  - These routes: `GET /api/trips/shared`, `PUT /api/trips/:tripId/shares { userIds }` → `{ sharedWith }`, and `GET /api/members` → `{ members }`.

- [ ] **Step 1: Write the failing tests.**
  - `tripsService.test.ts`:
    - `shareTrip` by a non-owner throws `ForbiddenError`;
    - `shareTrip(owner, id, ['u2','u2','owner-id'])` stores `['u2']`;
    - `listSharedWith` filters `{ sharedWith: viewerId, deletedAt: null }` and returns `ownerName`.
  - `membersService.test.ts`: `listMembers` maps `_id` to `userId` and excludes the viewer; `existingIds` drops unknown IDs.
  - `trips.integration.ts`:
    - `GET /api/trips/shared` is not swallowed by `/:tripId`;
    - `PUT /shares` passes only `existingIds` results to the service.
- [ ] **Step 2: Run** `npm test -- tripsService membersService trips.integration`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Register `/shared` before `/:tripId`.
  - `MembersService` reads better-auth's `user` collection through the db handle `index.ts` already has. Confirm the stored `_id` string equals the session `user.id`.
- [ ] **Step 4: Run** `npm test` and `npm run typecheck` in `server/`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: share trips with members`.

### Task 11: Client "Shared with me" and share picker

**Files:**
- Create: `client/src/api/MembersApi.ts`, `client/src/queries/members.ts`, `client/src/components/SharePicker.tsx`
- Modify: `client/src/api/TripsApi.ts`, `client/src/types.ts`, `client/src/queries/trips.ts`, `client/src/api/ApiProvider.tsx`, `client/src/main.tsx`, `client/src/pages/TripList.tsx`, `client/src/pages/Itinerary.tsx`, `client/__tests__/support/stubApis.ts`
- Test: `client/__tests__/Trips.integration.tsx`, `client/__tests__/SharePicker.test.tsx`

**Interfaces:**
- Consumes: the Task 10 routes.
- Produces:
  - `TripsApi.listSharedTrips(): Promise<TripSummary[]>` and `TripsApi.shareTrip(tripId: string, userIds: string[]): Promise<string[]>`.
  - `MembersApi.listMembers(): Promise<Member[]>`.
  - `tripKeys.shared = () => ['trips', 'shared']`.
  - `useSharedTrips()`, `useShareTrip(tripId)` and `useMembers()`.

- [ ] **Step 1: Write the failing tests.**
  - `Trips.integration.tsx`: at `/trips?view=shared`, the list shows shared trips with "From Ana Wu". The "My trips" tab returns to the owner's list.
  - `SharePicker.test.tsx`:
    - it lists members with checkboxes pre-ticked from `sharedWith`, ignoring IDs not in the member list;
    - saving calls `trips.shareTrip(tripId, ['u2'])`.
- [ ] **Step 2: Run** `npm test -- Trips.integration SharePicker`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The tabs read and write `view` through the URL search params.
  - `Itinerary` shows "Share with…" next to the existing share action, for the owner only. It opens `SharePicker` in a `Sheet`.
  - A successful share invalidates `tripKeys.detail(tripId)`.
- [ ] **Step 4: Run** `npm test` and `npm run typecheck` in `client/`, then `npm run lint` at the root. Expected: PASS.
- [ ] **Step 5: Capture screenshots, then commit** `feat: add shared with me and the share picker`.
