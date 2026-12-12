# Plan page fits phone screens (#17)

## Cause

Two inputs keep their natural width and push the page wider than the phone.

- `.price` in `client/src/pages/Plan.module.css` is a flex container with `min-width: auto`. The gas price input inside it is 176 px wide, so `.price` overflows its 111 px spec card at 390 px.
- The start input in `client/src/components/StartPointPicker.module.css` has no width. Its natural width gives the start field a 349 px min-content width, which is wider than the 320 px column at 360 px.

## Change

1. Add `min-width: 0` to `.price`, so the gas price input shrinks to its card.
2. Give the start input `width: 100%`, so it no longer sets the field's minimum width.
3. Check `/plan` at 360, 390, 440 and 1280 px, with and without parks, in headless Chrome.
4. Commit before and after screenshots at 390 and 1280 px under `docs/screenshots/17/`.

jsdom does no layout, so a unit test cannot see the overflow. The headless Chrome check covers it.
