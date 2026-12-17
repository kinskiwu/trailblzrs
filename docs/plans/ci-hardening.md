# Plan: run typecheck and build in the required check (#328)

## Goal

The required `check` job catches type and build breaks before merge, and gitleaks scans each commit.

## Files

All three are gate files, so they go in one gate-only PR:

- `.agent-safeguards.toml`: add `typecheck` and `build` commands to `full`.
- `.github/workflows/integration_tests.yml`: delete it. `check` already runs its tests, and the Render deploy uses `autoDeployTrigger: commit`, so nothing reads its status on `main`.
- `.pre-commit-config.yaml`: add the official gitleaks hook, pinned to the v8.30.1 commit SHA.

## Proof

- `npm run lint`, client and server `npm test` and `npm run typecheck`, and `npm run build` after the `install` command, all pass locally.
- `gitleaks git` over the full history runs once, and the owner gets its findings without secret values.
- `check` runs the new commands on the next PR, because the gate reads the base branch's config.
