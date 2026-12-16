# Small copy pass (#290)

Rows K1 to K5 of `docs/design/voice-and-states.md`, applied as written.

1. Write one parametrized test that renders each site and expects the new text. Commit it red.
2. Change the five strings.
3. Delete the `.eyebrow` rule in `client/src/pages/Explore.module.css`.
4. Update the old-text assertions in `UpdatePrompt.test.tsx` and `Explore.integration.tsx`.
5. Capture before and after screenshots into `docs/screenshots/290/`.
6. Delete this plan in the PR.

Left alone: the `Combined miles per gallon` aria-label, which tests and the design doc do not cover.
