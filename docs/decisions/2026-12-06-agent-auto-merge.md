# Decision: agents may merge their own PRs

Date: 2026-12-06. Decided by: repo owner.

Agent PRs, including task PRs built from `docs/superpowers/plans/2026-12-06-finish-trailblzrs.md`, merge without the owner's per-PR approval when every condition below holds. This is step 4 (auto-merge) of agent-safeguards' promotion ladder, recorded as that step requires.

## Checks that must pass

All of these, on the PR's latest commit:

1. Every required check is green: the agent-safeguards `agentic` `check` job and the integration test workflow (client and server tests plus `tsc --noEmit`).
2. Two fresh reviewer agents, started after the PR opened and given only the PR, its issue, and for a task PR the plan task and the spec, each report no blocking finding:
   - a correctness review (`/code-review high <PR> --comment`);
   - a conformance review. For a task PR: does the diff do what the task's Interfaces block and test list say, stay inside its files, and keep the Global Constraints? For any other PR: does the diff meet its issue's acceptance criteria and stay inside the scope the issue and PR state?
3. Every blocking finding from either reviewer is fixed, verified, and re-reviewed by a new reviewer agent.
4. The branch is rebased on the current `main`.

## Other agent PRs

Gate-only PRs (protected paths: `.github/workflows/**`, `.agent-safeguards.toml`, `.pre-commit-config.yaml`, `.claude/settings.json`, `renovate.json`, `AGENTS.md`, `CLAUDE.md`) and docs PRs outside the plan merge under the same checks. agent-safeguards' `gate-change` still keeps protected paths in gate-only PRs.

## Never auto-merged

These wait for the owner:

- Any PR whose reviewers disagree, or that a reviewer marks "needs owner".
- Any change to branch protection, and any merge that would need `--admin`.

## Amendments

- 2026-12-06: the owner extended auto-merge to every agent PR, in their words: "you have been authorized to review and merge for me going forward." Asked whether PRs that change the merge rules, `AGENTS.md`/`CLAUDE.md`, CI workflows or the safeguards config should still wait for them, the owner chose "Agents merge everything".
- 2026-12-06: the owner removed the limit on open agent PRs, in their words: "There should be no limit of how many PRs can be open".
- 2026-12-10: Renovate PRs merge under the same checks as agent PRs. Asked whether to review and merge Renovate PRs under the same rules as agent PRs, the owner said "Yes, same rules". A Renovate PR has no issue, so its conformance review checks the diff against the PR's title and body.

## Undo

Each PR is rebase-merged (`gh pr merge <PR> --rebase --delete-branch`, never `--admin`), so each branch commit lands on `main` as written. Find the PR's commits on `main` (their SHAs differ from the branch's) and revert that range with `git revert <oldest>^..<newest>` on a branch, then open a PR for it.

## Automatic demotion

If any auto-merged PR is reverted, auto-merge stops: every later PR waits for the owner's word until the owner records a new decision here.
