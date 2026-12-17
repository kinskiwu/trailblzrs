# Decision: agents may merge their own PRs

Date: 2026-12-06. Decided by: repo owner.

Agent PRs merge without the owner's per-PR approval when every condition below holds. This is step 4 (auto-merge) of agent-safeguards' promotion ladder, recorded as that step requires.

## Checks that must pass

All of these, on the PR's latest commit:

1. Every required check is green: the agent-safeguards `agentic` `check` job, which runs lint, client and server typecheck and tests, and the production build.
2. Unless the PR is docs-only (see "Docs-only PRs"), two fresh reviewer agents, started after the PR opened and given only the PR and its issue, each report no blocking finding:
   - a correctness review (`/code-review high <PR> --comment`);
   - a conformance review: does the diff meet its issue's acceptance criteria and stay inside the scope the issue and PR state?
3. Every blocking finding from either reviewer is fixed, verified, and re-reviewed by a new reviewer agent.
4. The branch is rebased on the current `main`.

## Other agent PRs

Gate-only PRs (protected paths: `.github/workflows/**`, `.agent-safeguards.toml`, `.pre-commit-config.yaml`, `.claude/settings.json`, `renovate.json`, `AGENTS.md`, `CLAUDE.md`) merge under the same checks, reviewers included. agent-safeguards' `gate-change` still keeps protected paths in gate-only PRs.

## Docs-only PRs

A docs-only PR changes only Markdown files under `docs/`, and none of them is a protected path. It merges once every required check is green and the branch is rebased on the current `main`. It needs no reviewer agents. A PR that also touches any other file, such as `AGENTS.md`, `CLAUDE.md` or code, is not docs-only and gets reviewers.

## Never auto-merged

These wait for the owner:

- Any PR whose reviewers disagree, or that a reviewer marks "needs owner".
- Any change to branch protection, and any merge that would need `--admin`.

## Amendments

- 2026-12-06: the owner extended auto-merge to every agent PR, in their words: "you have been authorized to review and merge for me going forward." Asked whether PRs that change the merge rules, `AGENTS.md`/`CLAUDE.md`, CI workflows or the safeguards config should still wait for them, the owner chose "Agents merge everything".
- 2026-12-06: the owner removed the limit on open agent PRs, in their words: "There should be no limit of how many PRs can be open".
- 2026-12-10: Renovate PRs merge under the same checks as agent PRs. Asked whether to review and merge Renovate PRs under the same rules as agent PRs, the owner said "Yes, same rules". A Renovate PR has no issue, so its conformance review checks the diff against the PR's title and body.
- 2026-12-13: docs-only PRs need no reviewer agents. The owner said: "For the documentation, no need to review".
- 2026-12-16: the integration test workflow was removed, and the `check` job took over its typecheck. `check` also runs the production build.

## Undo

Each PR is rebase-merged (`gh pr merge <PR> --rebase --delete-branch`, never `--admin`), so each branch commit lands on `main` as written. Find the PR's commits on `main` (their SHAs differ from the branch's) and revert that range with `git revert <oldest>^..<newest>` on a branch, then open a PR for it.

## Automatic demotion

If any auto-merged PR is reverted, auto-merge stops: every later PR waits for the owner's word until the owner records a new decision here.
