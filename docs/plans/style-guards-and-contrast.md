# Style guards and contrast (#129)

1. Add Stylelint guards for `**/*.module.css`; watch `npm run lint` fail.
2. Move `rgb()` literals, raw `font-weight` and raw `z-index` onto tokens at today's values.
3. Add `--selected-bg` and `--selected-ink`; use them on the four selected states.
4. Give dark mode its own `--accent-ink`; raise light `--muted` to 4.5:1 on every background.
5. Remove the focus ring from `h1[tabindex='-1']`.
6. Capture before and after screenshots at 390 and 1280 px.
7. Delete this plan in the last commit.
