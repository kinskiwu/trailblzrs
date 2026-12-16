# Empty-state van (#282)

## Steps

1. Test first: `EmptyStateArt` is `aria-hidden` and has an empty `alt`.
2. Test: the image source is the one ringless van for both themes.
3. Test: the reduced-motion rule turns the animation off.
4. Add `client/src/assets/empty-state-van.png` and `EmptyStateArt.tsx` with its CSS module.
5. Render it above "No trips yet" in `TripList.tsx`; leave the copy alone.
6. Check `npm run build` precache stays at 700 KiB or under.

## Decisions

- One PNG serves both themes; the owner's two icon files draw the same van.
- The PNG is not precached: at 13.6 KB it would push the precache past 700 KiB.
- The shadow colour is a role token so dark mode can deepen it.
