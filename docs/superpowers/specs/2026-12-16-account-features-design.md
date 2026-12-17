# Account features: theme, invites, profile, sharing

Date: 2026-12-16. Status: approved by the owner, not yet planned.

## Intent

Make Trailblzrs feel personal for the people on one deployment, with a small set of account features:

1. A light, dark or system theme that follows the account.
2. Joining by invite link instead of the `users:add` CLI.
3. A profile: display name, email and an avatar.
4. Sharing a trip with specific people, and a "Shared with me" view next to "My trips".

One deployment serves **a few households** (owner's words). Forkers deploy their own copies with the Deploy to Render button. So every feature must work with no extra accounts and no paid services.

## Goals

- A new person joins from a link sent by text or chat. They set their own name, email and password.
- A forker's first sign-up works from the browser, with no shell on the server.
- A user changes their name, email and theme from one Account page.
- A trip owner shares a trip read-only with chosen members; those members find it under "Shared with me".
- Links already sent keep working.

## Non-goals

- Admin role, banning or removing users in the app. Removing a user stays a CLI task.
- Email sending of any kind: magic links, email codes, verification email, emailed invites.
- Social sign-in (Google OAuth) and passkeys.
- Photo uploads or preset avatar images.
- Household or group entities.
- Edit access for anyone but the owner.

## Anti-goals

A design fails, even if it works, when it:

- adds a step that needs a paid service or an extra account for a forker;
- stores data in localStorage, sessionStorage or IndexedDB (project rule);
- adds a billed Google Maps call;
- lets someone without an invite create an account on a running deployment.

## Constraints

- better-auth 1.7.30 with the MongoDB adapter, set up in `server/src/auth.ts`.
- Server dependency injection follows `CLAUDE.md`. Services, controllers and auth options take dependencies as arguments. Only `server/src/index.ts` and `server/scripts/` build real ones.
- Client server data goes through TanStack Query hooks in `client/src/queries/` and API classes in `client/src/api/`.
- Atlas free tier is 0.5 GB.
- Today, `getTripById` lets any signed-in user read any trip by its ID. `listTrips` returns only the owner's trips. Only the owner edits (`docs/decisions/2026-12-06-family-accounts.md`).

## Approaches considered

### Sharing

| Approach | Trade-off | Outcome |
|---|---|---|
| **Per-trip shares**: `sharedWith: [userId]` on Trip | One field and a picker; works across households | **Chosen by the owner** |
| Households: each user in a household, trips visible to the household | New collection, membership management, rules for people in two households; better-auth's organization plugin brings invites and roles not needed here | Not chosen |

### Joining

| Approach | Trade-off | Outcome |
|---|---|---|
| **One-time invite links** guarded by better-auth hooks | No email provider; needs an invite collection | **Chosen by the owner** |
| Admin creates accounts in the app (admin plugin) | The admin handles other people's passwords | Not chosen |
| Email allow-list | Without verification email, whoever types an allowed address first takes it | Not chosen |
| Magic link or email code | Every forker must set up an email provider and sending domain | Not chosen |

### Avatar

| Approach | Trade-off | Outcome |
|---|---|---|
| **Initials on a colour** derived from the user ID | No storage, client only | **Chosen by the owner** |
| Preset avatar icons | Icons need designing | Not chosen |
| Photo upload | Upload, resize, size limits, cleanup, Atlas space or a file host | Not chosen |

## Design

### Theme

- Each user gets a `theme` field: `system`, `light` or `dark`, default `system`.
- It is a better-auth additional field with `input: true`, so the user can set it (https://www.better-auth.com/docs/concepts/database).
- The server accepts only those three values.
- The client sets the theme on the document root. `light` and `dark` override the `prefers-color-scheme` rules in `client/src/styles/tokens.css`.
- `system` keeps today's behaviour. The `theme-color` meta tags in `client/index.html` follow the same choice.
- The choice is stored only in MongoDB. An overriding user may see the system theme until the session loads; that is accepted.

### Invites and sign-up

- A new `Invite` collection holds a random unguessable token and the inviter's user ID.
- Each invite also has `expiresAt`, 7 days after creation, and `usedBy` / `usedAt`. A TTL index removes expired invites.
- Any signed-in member can create an invite. The client shows a `/join/<token>` link.
- That link shares and copies like trip links do (`client/src/lib/shareTrip.ts`).
- Each member sees their own pending invites and their expiry dates in an Invites section of the account menu.
- A member can cancel any of their pending invites. A cancelled invite stops working at once.
- `/join/<token>` shows the sign-up form: name, email and password, with the length limits in `server/src/auth.ts`.
- An expired, used or cancelled token shows a plain message and no form.
- better-auth's `emailAndPassword.disableSignUp` becomes `false`. Two guards keep sign-up invite-only:
  - `hooks.before` on `/sign-up/email` rejects a request without a valid, unused, unexpired token (https://www.better-auth.com/docs/concepts/hooks).
  - `databaseHooks.user.create.before` rejects any request-driven user creation without a valid invite (https://www.better-auth.com/docs/concepts/database).
- In better-auth 1.7.30, `internalAdapter.createUser` runs the same database hooks (`server/node_modules/better-auth/dist/db/internal-adapter.mjs`).
- So the guard lets through creations that come from no request, or `users:add` and `seedDevUser` break. Tests cover both cases.
- A token creates at most one user, even when two people use it at once.
- A sign-up that fails for another reason, such as an email already in use, leaves the token usable.
- **First user:** an empty deployment allows one sign-up without an invite, for the email in `OWNER_EMAIL` only.
- The forker sets `OWNER_EMAIL` in the Render dashboard at deploy time.
- With no `OWNER_EMAIL` and no users, sign-up stays closed and the CLI remains the way in.
- The CLI scripts (`users:add`, `users:reset-password`, `trips:assign-owner`) stay as the recovery path.

### Profile

- An **Account page**, reached from the account menu, holds name, email, theme and the avatar preview.
- **Name:** better-auth `updateUser` changes it (https://www.better-auth.com/docs/concepts/users-accounts).
- Trips copy the owner's name, so a rename updates `ownerName` on every trip the user owns.
- **Email:** set `user.changeEmail.enabled: true` with `updateEmailWithoutVerification: true`.
- That needs no email provider, because users are created with `emailVerified: false` (`server/src/commands/userCommands.ts`).
- The user re-enters their current password before the change goes through. The new email is checked for format and uniqueness.
- **Avatar:** initials from the display name on a colour picked deterministically from the user ID.
- The colours come from palette C and pass contrast for the initials. No image is stored, and `user.image` stays unused.

### Sharing

- Trip gains `sharedWith: [String]`, indexed, holding user IDs.
- Only the owner can set `sharedWith`. Sharing grants read access only.
- A new member directory endpoint returns every other user's ID and display name, nothing else. The share picker uses it.
- A new "Shared with me" list returns live trips whose `sharedWith` includes the viewer. It lists them newest first, with the owner's name.
- "Shared with me" sits as a tab beside "My trips".
- The trip's share action gains "Share with…" to pick members, next to the existing copy-link behaviour.
- `getTripById` still lets any signed-in user read a trip by ID, so links already sent keep working.
- Being on `sharedWith` controls only what appears in "Shared with me".
- IDs of users removed with the CLI are ignored when listing.

## Delivery order

Each step is its own PR.

1. **Decision record** in `docs/decisions/`. It supersedes two parts of `2026-12-06-family-accounts.md`: sign-up being off, and My trips being the only list.
2. **Theme preference**: the user field, its validation, the client override and the toggle.
3. **Invites and first-user sign-up**: the Invite collection with create, list and cancel endpoints, and both guards.
   It also adds `OWNER_EMAIL`, the Invites section and the `/join/<token>` page. `OWNER_EMAIL` goes into the deploy config and README setup steps.
4. **Profile**: the Account page, name change with `ownerName` update, email change with password check, the initials avatar.
5. **Sharing**: `sharedWith`, share and unshare, the member directory, the picker and the "Shared with me" tab.

## Left to the builder

- How the invite token reaches `databaseHooks.user.create.before` in better-auth 1.7.30, and how it is claimed atomically.
- How the current-password check before an email change works with what better-auth 1.7.30 offers.
- Where the `ownerName` update runs: a better-auth database hook or a trips endpoint, within the dependency-injection rules.
- API routes, query keys, component names and page layout, following existing patterns.
- Whether "Shared with me" trips are available offline like owned trips.

## Defaults approved by the owner

- Any signed-in member can create invites; there is no admin role.
- Invites expire after 7 days and work once.
- The first user is limited to `OWNER_EMAIL`. So nobody who finds a fresh deployment's URL first can claim it.
- Email change asks for the current password.
- The member directory shows every member's name to everyone on the deployment.
