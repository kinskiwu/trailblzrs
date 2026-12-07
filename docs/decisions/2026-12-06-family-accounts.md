# Decision: family accounts and per-user trips

Date: 2026-12-06. Decided by: repo owner.

This replaces the non-goal "User accounts or login. Trips stay addressed by their UUID link." in `docs/superpowers/specs/2026-12-06-finish-trailblzrs-design.md`. It also replaces that spec's note that trips have no accounts.

- **Accounts:** Trailblzrs gets accounts for one family of about five people. They use Better Auth with email and password, users and sessions live in MongoDB, and the owner adds every account with a command, because sign-up is off. Firebase was set aside because it is a Google product and stores auth state in the browser by default. The owner's words: "use better auth".
- **Trips:** My trips lists only the signed-in person's trips, and only the owner can edit a trip. Any signed-in family member can read a trip from its link. The owner's words: "I prefer A".
- **Server dependency injection:** services and controllers take every dependency through the constructor, with no defaults. Only `server/src/index.ts` builds real ones, and no container library is used. The owner's words: "Let's go for manual wiring".

The design is `docs/superpowers/specs/2026-12-06-accounts-architecture-ux-design.md`.
