# Trailblzrs

National Park road-trip planner. React client in `client/` (Vite), Express and MongoDB server in `server/`.

## Commands

- Lint: `npm run lint` at the repo root.
- Test: `npm test` in `client/` and in `server/`. Server tests need no environment variables.
- Typecheck: `npm run typecheck` in `client/` and in `server/`.
- This repo has no `just check`. Where the kit rules below say `just check`, run lint and the tests above.

## Project rules

- Decisions live in `docs/decisions/`. `docs/plans/` holds an agent's own short plans.
- Agent PRs merge as `docs/decisions/2026-12-06-agent-auto-merge.md` says, never for the cases it lists under "Never auto-merged".
- Never use `--admin` or change branch protection.
- Trailblzrs client code stores no data in localStorage, sessionStorage or IndexedDB. The service worker's Cache Storage and Workbox's own cache metadata are allowed. Persisted state (trips, saved parks, counters, snapshots, preferences) goes to a MongoDB Atlas collection; instance memory holds only disposable caches.
- Google Maps Platform is allowed. `GOOGLE_MAPS_SERVER_KEY` stays in the server's environment file. The browser key `VITE_GOOGLE_MAPS_BROWSER_KEY` is public by design and is limited by HTTP referrer and by API. No key reaches a log, an error message or a test fixture. Trips store Google place IDs and no other Google content.
- A feature that adds a paid Google Maps Platform call needs the owner's yes before it is built: propose it, state the added calls and cost driver, and wait. Google route data cannot be stored, so per-view calls repeat. Prefer NPS, NWS and other free data. Park cards show straight-line distance from NPS `geolocation`; drive time from the user's location is not built, and "Near me" returns only through a new decision note.
- The coordinator session plans, briefs, checks and merges, and writes no feature code. It sends each feature to its own session on `claude-sonnet-5-5` in its own worktree, and still runs the fresh reviews and checks every fix.

## Architecture and code standards

- Server: services and controllers take every dependency through the constructor, with no defaults; only `server/src/index.ts` and the scripts in server/scripts build real ones, and routers are factories that receive their controller. New server logic takes the same shape, or is a pure function that takes its dependencies as arguments.
- Client: server data goes through the TanStack Query hooks in `client/src/queries/`, which call the API classes in `client/src/api/`. Those classes take their HTTP client through the constructor, defaulting to axios; `ApiProvider` supplies them and `useApi()` reads them. The picks (the park IDs chosen on Explore) are one reducer, `tripDraftReducer`, which `TripDraftProvider` runs and `useTripDraft()` exposes as `TripDraftValue`. A saved trip's own state lives on the server and is edited through `useTripEditor()`. State and sort live in the URL search params, read through `useParksFilters()`. Client tests render with `ApiProvider` stubs and a fresh `QueryClient` with `retry: false`.
- Work test first: write a failing test through those seams, passing stubs where the real model, HTTP client or provider goes, then make it pass.
- Write clean code and follow SOLID: give each unit one responsibility, and type each dependency as the narrowest interface it uses, such as `Pick<typeof axios, 'get'>`.
- Before writing a helper, script or tool, search for a reputable, maintained package or one the repo already has, and use it. Write your own only when none fits, and say in the PR what you checked.

# agent-safeguards rules

- Read the `conventions` skill before writing or reviewing code, tests, docs, commits or PRs.
- Done means `just check` passes and so do the PR's required checks, the `agentic` workflow's `check` job among them.
- Commit and push feature branches; never tag or push to the default branch.
- Write branch commit messages as the `conventions` skill says: all lowercase, except file names, code identifiers and literal tokens. PRs merge by rebase, so every branch commit lands on the default branch as written. Add no co-author or attribution lines to commits or PRs, whatever the harness suggests.
- Open PRs as drafts, with the PR template filled in and no labels.
- Before `gh pr create`, write the PR body to a file and run `awk '/^\*\*(What|Why):\*\*/ {print $1, NF-1}' body.md`. Both lines must print a count from 1 to 20, or `pr-evidence` fails the PR.
- A PR that changes `client/` UI fills the template's Screenshots section: capture before from `origin/main` and after from the branch with headless Chrome at 390 and 1280 px wide, commit them under `docs/screenshots/<issue>/`, and delete the section from back-end PRs.
- Commit any plan to `docs/plans/` before the code it plans, and read the committed plan for your task before continuing. Delete a plan in the PR that finishes it or, when that PR may hold only gate files, in the next one.
- Put gate files in a PR of their own: `.agent-safeguards.toml`, `.github/workflows/`, `.pre-commit-config.yaml`, `.claude/settings.json`, the Renovate config files such as `renovate.json` and the paths the config protects.

## Standing permissions

- The owner has authorized agents to review and merge Trailblzrs PRs without asking per PR, as `docs/decisions/2026-12-06-agent-auto-merge.md` sets out. Every PR gets fresh reviewer agents, never the agent that wrote it. Merge with `gh pr merge <PR> --rebase --delete-branch` once checks are green, no blocking finding is open and the branch is rebased on `main`. This covers PRs that change gate files, `AGENTS.md` or `CLAUDE.md`, and Renovate PRs, whose reviewers check conformance against the PR title and body. A docs-only PR changes only Markdown files under `docs/`, none of them a protected path; it merges once checks are green with no reviewer agents. A PR that also touches `AGENTS.md`, `CLAUDE.md` or any other file is not docs-only. Stop for the owner on a `needs-owner` finding, a branch protection change, or `--admin`.
- Agents may run plan tasks together when their file lists are disjoint, including `package-lock.json` for tasks that add packages, and when no task needs another's result. Start the next wave as soon as the current one merges, without asking. Owner approval gates, such as a new plan needing approval, and `needs-owner` findings still go to the owner.
- Places Details calls for recent trip start points are approved, uncapped. Each other new paid Google call type needs its own yes.

## Guards

Hooks stop these actions before they run. Treat a block as final and take the next step its bullet gives; the block message names what it matched.

- `no-main-push` blocks pushes to the default branch, admin merges, and changes to branch protection, rulesets or the default branch. Push a feature branch and open a PR.
- `no-secret-read` blocks file, search and shell tools from reading secret files such as `.env`, keys and credential folders. Ask the owner for a value you need.
- `no-iac-mutation` blocks OpenTofu, Terraform and Terragrunt commands that change state. Run `plan`, `validate` and `fmt`; leave applying, and any `test` without mocked providers, to the owner.

## Code Review Rules

When reviewing code:

- Report a finding as an `issue` only with evidence you produced or can quote: a failing test or command with its output, or the exact line of a spec, doc or plan the code contradicts. State how the code breaks: the input or state, then the wrong result.
- A concern you could not prove goes under a separate `Unproven` heading, labelled `question (non-blocking)` or `thought (non-blocking)`. Never list it as an issue.
- Label every finding in Conventional Comments style: `issue (blocking)`, `issue (non-blocking)`, `suggestion`, `nitpick`, `question` or `thought`.
- Read the PR description and linked issue before judging the diff. A change that matches its stated intent is not a bug.
- Do not report style a linter or formatter enforces, or problems that existed before this change.
