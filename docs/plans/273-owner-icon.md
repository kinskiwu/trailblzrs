# Plan: owner's trailblzrs icon (#273)

1. Test first: one table test that manifest icons and `index.html` icon links point at files in `client/public/`, and that the favicon links carry light and dark media queries. Run it red.
2. Build icons with `sips` from `/Users/kinskiwu/Documents/trailblzrs_*.png`: home-screen icons from the light icon, maskable from the light icon inside the 80% safe zone, 32 px favicons from the transparent icons.
3. Link the favicons in `client/index.html`; the manifest paths stay.
4. Update the decision doc and the design doc.
5. Capture screenshots under `docs/screenshots/273/`, run every check, delete this plan.
