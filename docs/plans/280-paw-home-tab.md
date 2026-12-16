# Paw Home tab (#280)

1. Test first: the Explore tab shows a paw icon and keeps its name; the current-tab rule uses the mint roles.
2. Add `IconPaw` to `client/src/components/icons.tsx` as an original inline SVG.
3. Point the Explore tab at `IconPaw`; restyle the current tab with `--highlight` and `--on-highlight`.
4. Add the `--highlight` on `--inverse-bg` state pair to `client/__tests__/tokens.test.ts`.
5. Capture before and after screenshots, then delete this plan.
