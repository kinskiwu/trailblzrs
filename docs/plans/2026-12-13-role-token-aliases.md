# Role-token aliases (#160)

1. Add `client/__tests__/tokens.test.ts`. It reads `client/src/styles/tokens.css`, resolves `var()` chains in light and dark, and checks contrast pairs and alias equality. It fails first, because the role names do not exist.
2. In `tokens.css`, rename look names to role names at today's values. Keep each old name as an alias in `:root`. The dark block sets role names only. Add `--motion-fast` and `--motion-slow`.
3. Capture 390 and 1280 px screenshots before and after under `docs/screenshots/160/`.
4. Delete this plan in the same PR.
