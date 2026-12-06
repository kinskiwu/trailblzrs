# Decision: agents may merge their own task PRs

Date: 2026-12-06. Decided by: repo owner.

Task PRs built from `docs/superpowers/plans/2026-12-06-finish-trailblzrs.md` merge without the owner's per-PR approval when every condition below holds. This is step 4 (auto-merge) of agent-safeguards' promotion ladder, recorded as that step requires.

## Checks that must pass

All of these, on the PR's latest commit:

1. Every required check is green: the agent-safeguards `agentic` `check` job and the integration test workflow (client and server tests plus `tsc --noEmit`).
2. Two fresh reviewer agents, started after the PR opened and given only the PR, the plan task and the spec, each report no blocking finding:
   - a correctness review (`/code-review high <PR> --comment`);
   - a plan-conformance review: does the diff do what the task's Interfaces block and test list say, stay inside its files, and keep the Global Constraints?
3. Every blocking finding from either reviewer is fixed, verified, and re-reviewed by a new reviewer agent.
4. The branch is rebased on the current `main`.

## Never auto-merged

These wait for the owner:

- Any PR that touches a protected path: `.github/workflows/**`, `.agent-safeguards.toml`, `.pre-commit-config.yaml`, `.claude/settings.json`, `renovate.json`, `AGENTS.md`, `CLAUDE.md`. agent-safeguards' `gate-change` keeps these in gate-only PRs.
- Both Task 0 PRs.
- Any PR whose reviewers disagree, or that a reviewer marks "needs owner".

## Undo

Each PR is rebase-merged, so each branch commit lands on `main` as written. Revert the PR's commits with `git revert <first-sha>^..<last-sha>` on a branch, and open a PR for it.

## Automatic demotion

If any auto-merged PR is reverted, auto-merge stops: every later PR waits for the owner's word until the owner records a new decision here.

## Limits

At most three agent PRs open at once (agent-safeguards' default). A session that would open a fourth waits.

## Merge method

PRs merge by rebase: `gh pr merge <PR> --rebase --delete-branch`, never `--admin`. The owner chose "Rebase" on 2026-12-06, following the agent-safeguards kit.
