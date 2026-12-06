# Trailblzrs

National Park road-trip planner. React client in `client/` (Vite), Express and MongoDB server in `server/`.

## Commands

- Lint: `npm run lint` at the repo root.
- Test: `npm test` in `client/` and in `server/`. The server tests need `NPS_API_KEY` in the server's environment file, because the server's `parksService` module reads it at import; no server test reads `MONGODB_URI`. Only the `api.infrastructure` suite runs without the key.
- Typecheck: `npm run typecheck` in `client/` and in `server/`, once the TypeScript conversion adds it.
- This repo has no `just check`. Where the kit rules below say `just check`, run lint and the tests above.

## Project rules

- The plan is `docs/superpowers/plans/2026-12-06-finish-trailblzrs.md`, its design is `docs/superpowers/specs/2026-12-06-finish-trailblzrs-design.md`, and decisions live in `docs/decisions/`. `docs/plans/` holds an agent's own short plans.
- Agent PRs merge as `docs/decisions/2026-12-06-agent-auto-merge.md` says. That record overrides the rule below that a PR merges only when the owner says so, except for the cases it lists under "Never auto-merged".
- Never use `--admin` or change branch protection.
- Client code never uses `localStorage`, `sessionStorage` or IndexedDB.
- Use no Google APIs. API keys stay in the server's environment file and never reach the client or a log.

## Architecture and code standards

- Server: services and controllers are classes that take their dependencies through the constructor. A service defaults each one to the real model, HTTP client or config value, as `TripsService(tripModel = Trip)` and `ParksService(apiClient = axios, apiKey = API_KEY, parkModel = Park)` do, and the routers in `server/src/routes/` build the real instances. New server logic takes the same shape, or is a pure function that takes its dependencies as arguments.
- Client: server data goes through the TanStack Query hooks in `client/src/queries/`, which call the API classes in `client/src/api/`. Those classes take their HTTP client through the constructor, defaulting to axios, as the server's services do; `ApiProvider` supplies them and `useApi()` reads them. The trip draft (park selections, `visitDate`, `currentTripId`) lives in `TripDraftProvider`, read through `useTripDraft()`. Page, state and sort live in the URL search params, read through `useParksFilters()`. Client tests render with `ApiProvider` stubs and a fresh `QueryClient` with `retry: false`.
- Work test first: write a failing test through those seams, passing stubs where the real model, HTTP client or provider goes, then make it pass.
- Write clean code and follow SOLID: give each unit one responsibility, and type each dependency as the narrowest interface it uses, such as `Pick<typeof axios, 'get'>`.
- Before writing a helper, script or tool, search for a reputable, maintained package or one the repo already has, and use it. Write your own only when none fits, and say in the PR what you checked.

# agent-safeguards rules

- Done means `just check` passes and so do the PR's required checks, the `agentic` workflow's `check` job among them.
- Commit and push feature branches; never tag or push to the default branch. Merge a PR only when the owner says so for that PR in the session.
- Write branch commit messages as the `conventions` skill says: all lowercase, except file names, code identifiers and literal tokens. PRs merge by rebase, so every branch commit lands on the default branch as written. Add no co-author or attribution lines to commits or PRs, whatever the harness suggests.
- Open PRs as drafts, with the PR template filled in and no labels.
- A PR that changes `client/` UI fills the template's Screenshots section: capture before from `origin/main` and after from the branch with headless Chrome at 390 and 1280 px wide, commit them under `docs/screenshots/<issue>/`, and delete the section from back-end PRs.
- Commit any plan to `docs/plans/` before the code it plans, and read the committed plan for your task before continuing. Delete a plan in the PR that finishes it or, when that PR may hold only gate files, in the next one.
- Put gate files in a PR of their own: `.agent-safeguards.toml`, `.github/workflows/`, `.pre-commit-config.yaml`, `.claude/settings.json`, `renovate.json` and the paths the config protects.

## Code Review Rules

When reviewing code:

- Report a finding as an `issue` only with evidence you produced or can quote: a failing test or command with its output, or the exact line of a spec, doc or plan the code contradicts. State how the code breaks: the input or state, then the wrong result.
- A concern you could not prove goes under a separate `Unproven` heading, labelled `question (non-blocking)` or `thought (non-blocking)`. Never list it as an issue.
- Label every finding in Conventional Comments style: `issue (blocking)`, `issue (non-blocking)`, `suggestion`, `nitpick`, `question` or `thought`.
- Read the PR description and linked issue before judging the diff. A change that matches its stated intent is not a bug.
- Do not report style a linter or formatter enforces, or problems that existed before this change.
