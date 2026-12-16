# Palette C value swap (#246)

One PR, one `git revert`. Spec: Phase 5 of `docs/design/2026-12-13-next-features.md`.

## Steps

1. Test first, in `client/__tests__/`: the new pairs in `tokens.test.ts`; `theme-color` metas and `THEME_COLOR` equal `--bg`; no `--palette-*` outside `tokens.css`, and no 500 or 600 weights.
2. `tokens.css`: `--palette-*` values, role values in light and dark, the six new role tokens.
3. `.active-stop` text uses `--on-action`; the Plan slider thumb uses `--action-text`.
4. `THEME_COLOR` and the two metas move to `#f4f6fa` and `#0b1020`.
5. Weights: medium becomes 400, semibold becomes 700; drop the 500 and 600 font imports and the two tokens.
6. Fix the use count in the design doc, then measure the budgets and capture screenshots.
7. Delete this plan in the last commit.
