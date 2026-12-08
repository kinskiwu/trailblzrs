# Session prompt: build, review and merge one task

Start one Claude Code session per task, in the repo root. Paste the prompt below and replace `<N>` with the task number. Run tasks from the same wave in parallel sessions; start a wave only after every task it depends on is merged.

```text
Build Task <N> of the Trailblzrs plan in its own git worktree, open a pull request, have fresh agents review it, and merge it when it passes.

Read first, in full:
- docs/superpowers/plans/2026-12-06-finish-trailblzrs.md (the plan; your task, Global Constraints, Review Focus, Parallel waves)
- docs/superpowers/specs/2026-12-06-finish-trailblzrs-design.md (the design)
- docs/decisions/2026-12-06-agent-auto-merge.md (when you may merge, and when you must not)
- docs/design/ui-sketch.html if your task touches the UI (the approved design: match its layout, colours, type and copy; open it in a browser next to the app)

Build:
1. Check the "Parallel waves" table. If any task Task <N> depends on is not merged to main, stop and tell me which.
2. Create a worktree from the latest origin/main on branch task-<N>-<short-slug> (superpowers:using-git-worktrees). Install dependencies in that worktree only.
3. Run the agent-safeguards spec-check skill on Task <N> against the merged code. If the plan text lags merged code, fix the plan text in this branch; if they truly conflict, stop and ask me.
4. Open a GitHub issue for Task <N> following the agent-safeguards conventions skill: the task's goal, its Interfaces block and its test list as acceptance criteria, in the milestone for its phase (create it if missing).
5. Build it test-first, one plan step at a time (superpowers:test-driven-development). Write only the tests the task lists plus any Review Focus test it owns; no tests for CSS, snapshots or display-only components.
6. Run the task's verification commands and paste the real output. Never claim a pass you did not see.
7. Changes to protected paths (.github/workflows/**, .agent-safeguards.toml, .pre-commit-config.yaml, .claude/settings.json, renovate.json, AGENTS.md, CLAUDE.md) go in a separate gate-only PR, reviewed and merged like any other under docs/decisions/2026-12-06-agent-auto-merge.md.
8. Rebase on origin/main, push, and open the PR as a draft with "Closes #<issue>", following the conventions skill and the PR template.

Review (fresh agents, never yourself):
9. Start two new reviewer agents in parallel. Give each only: the PR number, Task <N>'s section of the plan, the Global Constraints, and the spec path. Do not give them your reasoning or your opinion of the code.
   - Correctness reviewer: run /code-review high <PR> --comment and return the findings, each marked blocking or not.
   - Plan reviewer: check that the diff does what Task <N>'s Interfaces block and test list say, touches only its files, keeps every Global Constraint, and has a passing test for each listed behaviour. Post findings as a PR review comment, each marked blocking, non-blocking or needs-owner.
10. Fix every blocking finding (superpowers:receiving-code-review: verify each one before changing code), re-run verification, push, and start a new correctness reviewer on the new commit. Repeat until no blocking findings remain.

Merge:
11. Merge only when every condition in docs/decisions/2026-12-06-agent-auto-merge.md holds (its "Checks that must pass", none of its "Never auto-merged" cases, and no "Automatic demotion" in force). Then run: gh pr ready <PR> && gh pr merge <PR> --rebase --delete-branch (never --admin). If any condition fails, do not merge: tell me why.
12. After the merge, remove the worktree and report: issue link, PR link, merge commit, test and typecheck output, review findings and how each was resolved, and anything skipped or left open.

Rules: stay inside Task <N>'s files and scope. Client code stores no data in localStorage, sessionStorage or IndexedDB; the service worker's Cache Storage and Workbox's own cache metadata are allowed. Google Maps Platform is allowed. The server key stays in server/.env; the browser key is public by design. No key reaches a log. Trips store Google place IDs and no other Google content. Never push to main, never use --admin, never change branch protection.
```
