# Plan page fits phone screens (#17)

## Cause

`.price` in `client/src/pages/Plan.module.css` is a flex container with `min-width: auto`. Its minimum width is the gas price input's 176 px natural width. The `.spec` card is 111 px wide at 390 px, so `.price` overflows it and the page scrolls to 456 px.

## Change

1. Add `min-width: 0` to `.price`, so the input shrinks to the card.
2. Check `/plan` at 360, 390, 440 and 1280 px, with and without parks, in headless Chrome.
3. Commit before and after screenshots at 390 and 1280 px under `docs/screenshots/17/`.

jsdom does no layout, so a unit test cannot see the overflow. The headless Chrome check covers it.
