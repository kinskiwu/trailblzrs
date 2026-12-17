# Landing Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the signed-out sign-in screen with a landing page built from the owner's banner art, with sign-in in a card or a phone sheet.

**Architecture:** `AuthGate` renders `Landing` where it rendered `SignIn`. The sign-in form becomes `SignInForm`, which the tablet and laptop card and the phone `Sheet` both render. A `useMediaQuery` hook picks the tier, and a pure `demoTrip` function drives the demo.

**Tech Stack:** React 19, TypeScript, CSS Modules, TanStack Query, Jest and Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-16-landing-page-design.md`

## Global Constraints

- Every colour comes from `client/src/styles/tokens.css`. The one new token is `--landing-ground`: `#fceecf` in light mode, `var(--palette-night)` in dark mode.
- The phone tier is `(width < 744px)`. Tablet is 744 px to 1023 px, and laptop is 1024 px and up.
- Sign-in copy is the same on every screen: the title "Welcome back", then "Invite only. Reach out to your family's admin."
- The footer reads "Designed and built by Kinski Wu", with "Kinski Wu" linking to `https://github.com/kinskiwu`.
- The page makes no API call except sign-in. It adds no paid Google call and stores nothing in localStorage, sessionStorage or IndexedDB.
- All images are crops of `docs/design/images/readme-hero-cat-crew-scenery.png`. No new artwork.
- Motion is CSS only, and none runs under `prefers-reduced-motion: reduce`.
- Tap targets are at least 44 px.

## Review Focus

1. A signed-out visitor opens a shared `/trips/abc` link on a phone. The sheet opens at once, and signing in shows that trip. Task 4 adds the test.
2. Sign-in fails inside the phone sheet. The error shows in the sheet, and the sheet stays open. Task 4 adds the test.
3. The viewport crosses 744 px while the sheet is open. The sheet closes and the card shows the form. Task 4 adds the test.
4. The session check fails with a network or server error. The offline behaviour is unchanged and no landing page shows. The existing `AuthGate` tests cover this and must still pass.
5. Dark mode and reduced motion. The art fades into night, and nothing animates. The screenshot step in Task 5 checks both.

---

### Task 1: Demo trip figures

**Files:**

- Create: `client/src/lib/demoTrip.ts`
- Test: `client/__tests__/demoTrip.test.ts`

**Interfaces:**

- Produces: `type DemoParkId = 'zion' | 'bryce' | 'capitol-reef' | 'arches' | 'canyonlands'`, `DEMO_PARKS: readonly { id: DemoParkId; name: string }[]` in loop order, `DEMO_START_PICKS: DemoParkId[]` (`arches`, `capitol-reef`, `bryce`), and `demoTrip(picked: ReadonlySet<DemoParkId>): { days: number; miles: number; fuelDollars: number } | null`.

- [ ] **Step 1: Write the failing tests**

Use one happy-path test and one `test.each`:

- No picks returns `null`.
- The tap order does not matter: `new Set(['arches', 'zion'])` equals `new Set(['zion', 'arches'])`.
- For `DEMO_START_PICKS`, `days === 3 + Math.ceil(miles / 300)` and `fuelDollars === Math.round((miles / 25) * 3.1)`.
- Miles for one park equal its Las Vegas leg there and back.

- [ ] **Step 2: Run** `cd client && npx jest demoTrip`. Expected: FAIL, module not found.

- [ ] **Step 3: Implement `demoTrip`**

Use a fixed table of sample road miles between consecutive stops, keyed by pairs, with Las Vegas as `'vegas'`. Walk Las Vegas, then the picked parks in `DEMO_PARKS` order, then back to Las Vegas, summing each leg. The figures must be plausible, such as Las Vegas to Zion at about 160 miles. Name `MILES_PER_DAY = 300`, `SAMPLE_MPG = 25` and `SAMPLE_GAS_PRICE = 3.1` as constants.

- [ ] **Step 4: Run** `cd client && npx jest demoTrip`. Expected: PASS.

- [ ] **Step 5: Commit** `feat: add the landing demo trip figures`.

### Task 2: Art crops and the landing ground token

**Files:**

- Create: `client/src/assets/landing/{banner-1440,banner-2172,scene,cat-driver,cat-map,cat-bed,sticker-paw,sticker-sun}.webp`
- Modify: `client/src/styles/tokens.css` (light and dark `--landing-ground`), `client/jest.config.js` (map `webp` to the image stub)

- [ ] **Step 1: Cut the crops** with Pillow from the spec's "Images" table, at quality 82. The cut is a one-off, so no script is committed. The PR body records the command and says Pillow was used because the repo has no image tool.
- [ ] **Step 2: Check the sizes.** Each portrait and sticker file is under 20 kB, `scene.webp` is under 150 kB, and `banner-2172.webp` is under 350 kB.
- [ ] **Step 3: Add the token and the jest mapping.** Change `'\\.(svg|png)$'` to `'\\.(svg|png|webp)$'`.
- [ ] **Step 4: Run** `cd client && npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: add landing art crops and ground token`.

### Task 3: Landing page with the sign-in card

**Files:**

- Create: `client/src/components/SignInForm.tsx`, `SignInForm.module.css`, `client/src/pages/Landing.tsx`, `Landing.module.css`
- Modify: `client/src/components/AuthGate.tsx` (render `Landing` for both `SignIn` branches)
- Delete: `client/src/pages/SignIn.tsx`, `SignIn.module.css`
- Test: `client/__tests__/AuthGate.integration.tsx`

**Interfaces:**

- Consumes: `DEMO_PARKS`, `DEMO_START_PICKS` and `demoTrip` from Task 1, and the images from Task 2.
- Produces: `SignInForm` with no props, which renders the `<form>` with Email, Password, the error alert and a "Sign in" submit button. It keeps `FAILURE_BY_STATUS`, `UNAVAILABLE`, `UNREACHABLE` and the autofill attributes from `SignIn.tsx`. Also `Landing`, a default export with no props.

- [ ] **Step 1: Update the failing tests.**
  - Set `ADMIN_COPY` to `"Invite only. Reach out to your family's admin."`.
  - Add a happy-path test: signed out, the page shows `heading` "Trailblzrs", the "Welcome back" heading, the three stop headings ("Try a Utah loop", "Read a park before you pick it", "Keep every trip") and a link "Kinski Wu" with `href` `https://github.com/kinskiwu`.
  - Add a demo test: unpicking "Arches" changes the miles text, and unpicking every chip shows "Pick a park to start".
  - Add `window.matchMedia` to `client/__tests__/setup.ts` as a `jest.fn` that returns `matches: false` and no-op listeners. The existing tests then see the wide layout.
- [ ] **Step 2: Run** `cd client && npx jest AuthGate`. Expected: the new tests FAIL, and the existing tests still pass.
- [ ] **Step 3: Build `SignInForm`** by moving the form out of `SignIn.tsx`. The scroll-to-top on unmount moves to `Landing`.
- [ ] **Step 4: Build `Landing`** to the spec's layout for tablet and laptop: the banner `<img srcSet>`, a visually hidden `h1` "Trailblzrs" through `usePageHeading('Trailblzrs')`, the headline, the card (portraits, "Welcome back", the copy line and `SignInForm`), the three stops on a CSS dashed route, the demo chips as `aria-pressed` buttons, and the footer.
  - Use `clamp()` for type and gutters.
  - Above 1440 px the banner stops growing and its sides fade through `mask-image`.
  - The bottom fade also uses `mask-image`.
  - The portraits settle in once on load, and the demo figures cross-fade when they change. Both sit inside `@media (prefers-reduced-motion: no-preference)`.
- [ ] **Step 5: Point `AuthGate`** at `Landing` in place of `SignIn`, and delete `SignIn.tsx` and its module.
- [ ] **Step 6: Run** `cd client && npm test && npm run typecheck && cd .. && npm run lint`. Expected: PASS.
- [ ] **Step 7: Commit** `feat: show the landing page when signed out`.

### Task 4: Phone layout and sign-in sheet

**Files:**

- Create: `client/src/lib/useMediaQuery.ts`
- Modify: `client/src/pages/Landing.tsx`, `Landing.module.css`
- Test: `client/__tests__/AuthGate.integration.tsx`

**Interfaces:**

- Produces: `useMediaQuery(query: string): boolean`, built on `useSyncExternalStore` over `matchMedia`, and `PHONE_QUERY = '(width < 744px)'`.

- [ ] **Step 1: Write the failing tests.** Add a helper that stubs `matchMedia`, so `PHONE_QUERY` matches and the change listeners can be fired.
  - At `/`, on a phone: no dialog shows at first. Clicking the bar's "Sign in" opens a dialog named "Welcome back" that holds the form. Escape closes it, and focus returns to the opener.
  - At `/trips/abc`, on a phone: the dialog is open at once. Signing in shows the shared trip, as the existing deep-link test does.
  - In the sheet, a 401 shows "That email and password don't match." inside the dialog, and the dialog stays open.
  - With the sheet open, firing a change to `matches: false` removes the dialog and shows the card's form.
- [ ] **Step 2: Run** `cd client && npx jest AuthGate`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement the phone tier.**
  - Show the bar (logo, the visible "Trailblzrs" heading, "Sign in"), the scene with its four stickers, the hero buttons "Sign in" and "Take the tour", the stops down the page with the demo under the first, and the footer.
  - The sheet is `<Sheet title='Welcome back' closeLabel='Close'>` holding the portraits, the copy line and `SignInForm`.
  - The sheet starts open when `pathname !== '/'` or `matchMedia('(display-mode: standalone)').matches`.
  - The card is not rendered on a phone, and the sheet is not rendered off one.
- [ ] **Step 4: Run** `cd client && npm test && npm run typecheck && cd .. && npm run lint`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: add the phone landing layout and sheet`.

### Task 5: Widths, screenshots and PR

- [ ] **Step 1: Check every width** in the spec's "Screen sizes" table with headless Chrome against `npm run dev`, in light and dark and with reduced motion. Look for no horizontal scroll, no clipped name, all three cats in view, and the card clear of the banner.
- [ ] **Step 2: Capture before and after** at 390, 820 and 1280 px. Before comes from `origin/main` and after from this branch. Save them under `docs/screenshots/<issue>/`.
- [ ] **Step 3: Run the full checks.** Run `npm run lint` at the root, and `npm test` and `npm run typecheck` in `client/` and in `server/`. Expected: PASS.
- [ ] **Step 4: Delete this plan, commit and push.** Open a draft PR with the template filled in, no labels, and the `awk` evidence check passing.
