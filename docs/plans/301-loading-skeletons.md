# Loading skeletons (#301)

1. Test first: each `LoadingSkeleton` variant renders a labelled status with no visible text and takes the heading focus ref; the sweep animates only `transform`, reads `--motion-sweep` and stops under reduced motion; Explore shows the labelled skeleton while parks load.
2. Add `--motion-sweep: 1400ms` to `client/src/styles/tokens.css`.
3. Add `LoadingSkeleton` with CSS Modules and role tokens only: `--track` blocks on `--bg` and `--surface`, a `--surface` sweep.
4. Swap L1 to L8 for it; `TripList.tsx` changes only its loading branch, and the trip page keeps its "Back to Trips" link.
5. Update the assertions that look for "Loading...".
6. Measure precache and main JS gzip before and after (631.30 KiB and 164.77 kB on main), take screenshots, delete this plan.
