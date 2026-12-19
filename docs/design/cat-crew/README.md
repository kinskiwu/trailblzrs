# Cat crew art

These scripts draw the eight cat animations in `client/src/assets/cats/`. Each cat is hand-authored SVG with CSS keyframes inside it.

## Files

- `stickers.mjs` holds each cat's look: fur, markings, eyes, ears and the shared head and body shapes.
- `set.mjs` holds the eight scenes, their props and their keyframes.
- `build.mjs` writes each scene as an animated SVG and a still SVG.

## Rebuild

Run `node docs/design/cat-crew/build.mjs` from the repo root. It prints each animation's gzipped size.

## Rules

- Animate only `transform` and `opacity`, in loops of 2 to 4 seconds.
- Each still SVG carries no animation, for `prefers-reduced-motion: reduce`.
- Check every change against the cats' real markings in `stickers.mjs` before you commit it.

## Drafts

`drafts/` keeps the earlier rounds the owner reviewed, numbered in order. The app uses none of them.

- `1-static-stickers`: the first still stickers.
- `2-first-animated`: the first animated round.
- `3-from-photos`: the cats redrawn from the owner's descriptions of their markings.
- `4-chin-split`: Maki's split chin and a plain grey Tamagotchi.
- `5-kawaii`: the kawaii redraw in the cat-van style.
- `6-maki-larger`: Maki made larger, before she was narrowed slightly.
