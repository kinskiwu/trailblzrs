# Landing page and sign-in design

Date: 2026-12-16. The owner approved the layout from mockups at phone, iPad and laptop sizes on 2026-12-16.

## Intent

Trailblzrs is a portfolio piece, not a product for sale. The landing page is what a visitor sees at trailblzrs.onrender.com while signed out. It shows the owner's engineering and UI/UX craft, and it should be fun to land on from a phone. People with an account sign in from the page in one step.

Accounts are invite-only, so most visitors have none. The page therefore shows the app through its own art and a small demo that needs no account. Sign-in stays one tap away for invited people.

## Goals

- "Trailblzrs" is the first thing a visitor sees, at every screen size.
- The owner's banner art, with the family and all three cats, carries the page.
- Phone, iPad and laptop get the same content and the same three stops, laid out for each screen.
- Sign-in is quick on a phone: one sheet with email and password, and password-manager autofill still works.
- The page looks right at the common widths listed under "Screen sizes".

## Non-goals

- Sign-up, invites or a "request access" form. Those belong to `docs/plans/account-features.md`.
- A shared demo account. Every trip a demo visitor planned would make paid Google routing calls.
- Pricing, plans, testimonials, partner logos or app-store badges.

## Anti-goals

- A sales page. Nothing implies a paid product or a wider launch.
- The 3:1 banner squeezed onto a phone so the family and the cats turn into specks.
- New brand marks or new illustration. Every picture comes from the owner's banner or the existing app icons.
- Any paid Google Maps call, and any data in localStorage, sessionStorage or IndexedDB.

## Approaches considered

1. **Show it, don't open it (chosen by the owner).** The page is the demo: the banner art, three feature stops and a demo that runs in the browser on sample data. It needs no server change and costs nothing per visitor.
2. **Shared demo account.** A "Try the demo" button signs visitors into one shared account. It is the most convincing option, but each planned trip makes paid Google routing calls, so it needs the owner's approval and abuse limits. Parked.
3. **Wait for sign-up.** Build the page after invite sign-up ships. This delays the page for nothing, since invites will still keep most visitors out.

## Where it lives

`AuthGate` renders `Landing` everywhere it renders `SignIn` today: when signed out at any path, and when the session check fails with an error that is not a network or server error. Signing in keeps the URL. A signed-out visitor who opens a shared `/trips/:id` link lands on the page and reaches that trip after signing in. No route is added.

On a phone, the sign-in sheet opens at once in two cases: the page was opened at a path other than `/`, or it was opened from the installed app (`display-mode: standalone`). Both visitors came to sign in.

## Layout

The content and its order are the same at every size:

1. **Name and sign-in.**
   - Phone: a bar with the cat-van logo, "Trailblzrs" in Plus Jakarta Sans 800, and a "Sign in" button.
   - iPad and laptop: the wordmark painted in the banner is the name. There is no bar, because the sign-in card is already on screen.
   - The page's `h1` reads "Trailblzrs" at every size. It is visually hidden where the painting shows the name.
2. **Art.**
   - Phone: the van interior cut from the banner (the family and the map cat), about 4:3 with rounded corners. The driving cat and the bed cat sit on its bottom corners as round portraits. The paw and sun stickers from the banner's sky sit on its top corners. The painted wordmark is not used.
   - iPad and laptop: the whole banner at full width, with no side fade, so the painted wordmark is complete. A mask on the image fades its lower part softly into the page, with no hard edge.
3. **Headline.** "Pack the van. The cats are coming." with "The cats" in the pick text colour. Under it, one line: "Pick parks, set how far you'll drive each day, and get a day-by-day route with weather and fuel cost."
4. **Sign-in.**
   - Phone: "Sign in" and "Take the tour" buttons. "Sign in" opens a sheet. "Take the tour" scrolls to the first stop.
   - iPad and laptop: the sign-in card sits beside the headline, below the art, and covers none of it.
   - The card and the sheet hold the same content: the three cat portraits in a row, "Welcome back", the line "Invite only. Reach out to your family's admin.", Email, Password and a cobalt "Sign in" button. That line is the same on every screen, and the page says nothing else about access.
5. **Three stops** on a dashed orange route drawn in CSS, which echoes the dashed route painted in the banner. Each stop is marked by one cat portrait, with the cat's name above the stop title:
   - "Try a Utah loop" (Tamagotchi, the grey tabby driving): "Tap parks and watch days, miles and fuel change. Sample data, no account."
   - "Read a park before you pick it" (Nami, the brown tabby on the map): "Photos, alerts and the forecast for your day."
   - "Keep every trip" (Maki, the tuxedo in the bed): "Offline reading, sharing, GPX and calendar export."

   On a phone the route runs down the page and the demo sits under the first stop. On iPad and laptop the route runs across the page and the demo sits below the row.

6. **Footer.** One line: "Designed and built by Kinski Wu", with "Kinski Wu" linking to https://github.com/kinskiwu. This page shows no NPS, NWS, fueleconomy.gov or Google content, and none of their terms requires a credit on it. The app keeps its credits where their content appears.

The background is the cream from the art, `#fceecf`, which is already the maskable icon's background. It fades to the page base further down. It becomes one new token, `--landing-ground`, set to the cream in light mode and to the night base in dark mode. The art itself is never recoloured. In dark mode the banner fades into night, and the phone's rounded scene and portraits sit on night unchanged.

## Sign-in behaviour

- **One form in the page.** `useMediaQuery('(width < 744px)')` is a small hook that follows `matchMedia` changes. On a phone the form renders only inside the sheet. On tablet and laptop it renders only in the card, and the bar shows no button. The page never holds two Email fields.
- **Phone openers.** The bar's "Sign in" and the hero's "Sign in" both open the sheet. While the sheet is closed, they are the only buttons named "Sign in". While it is open, `inert` hides them, so the form's submit button is the only one. Existing tests keep their single `getByRole('button', { name: 'Sign in' })` queries. Under jsdom, `matchMedia` reports the wide layout.
- **The sheet.** It is `Sheet` as it is, with the title "Welcome back", `closeLabel` "Close" and no `action` footer. The form, with its submit button, sits in the body, so Enter submits and password managers see one form. Focus goes to the sheet container, as `Sheet` already does, so the iOS keyboard does not jump up. If the viewport widens past 744 px while the sheet is open, the sheet closes and the card shows the form. Typed values are lost, which is acceptable for two fields.
- **Opening at once.** Only on a phone: when the page was opened at a path other than `/`, or in the installed app.
- **Copy.** One line under the title: "Invite only. Reach out to your family's admin." It covers new accounts and password resets alike. This replaces `ADMIN_COPY`, and the AuthGate tests that assert it change with it. The error messages for 401, 429 and a network failure stay as they are.
- **Page heading.** `Landing` calls `usePageHeading('Trailblzrs')` on its `h1` and keeps the scroll-to-top on unmount from `SignIn`. `pages/SignIn.tsx` and its CSS module are deleted.

## The demo

Five sample Utah parks appear as toggle chips: Arches, Canyonlands, Capitol Reef, Bryce Canyon and Zion. Arches, Capitol Reef and Bryce Canyon start picked. Picking changes three figures: days on the road, miles and the fuel estimate. The demo calls no API and labels the figures as samples. The chips use the existing picked-park orange and paw.

`demoTrip(picked)` is a pure function with these rules:

- The loop starts and ends in Las Vegas and visits the picked parks in a fixed order: Zion, Bryce Canyon, Capitol Reef, Arches, Canyonlands. The order in which they were tapped does not matter.
- Miles are the sum of sample leg miles from a fixed table of distances between the stops, including Las Vegas.
- Days are one per picked park, plus `ceil(miles / 300)` driving days.
- Fuel is `miles / 25 mpg × $3.10`, rounded to whole dollars.
- With no parks picked, it returns `null`, and the demo shows "Pick a park to start" in place of the figures.

## Screen sizes

The page has three layout tiers, with fluid type and spacing inside each:

| Tier   | Viewport width    | Layout                                                          |
| ------ | ----------------- | --------------------------------------------------------------- |
| Phone  | below 744 px      | stacked; cut-out art; sign-in sheet                             |
| Tablet | 744 px to 1023 px | whole banner; card beside the headline; stops across            |
| Laptop | 1024 px and up    | as tablet, with wider gutters and content capped at a max width |

Rules across the tiers:

- Type and spacing use `clamp()` between the tier edges, so no width between two breakpoints looks cramped or stretched.
- Above about 1440 px the banner stops growing, so it never fills more than about half of a 1080 px-tall screen. Its sides then fade into the ground.
- Every tap target is at least 44 px.
- The bar and the sheet respect safe-area insets.
- A phone held sideways is wider than 744 px, so it gets the tablet layout and the page scrolls.

The page is checked at these CSS viewport widths:

| Group              | Widths                                   | Devices                                                                                                                                            |
| ------------------ | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phones             | 360, 390, 402, 412, 420, 440             | Galaxy S25 and S26 (360); iPhone 16e (390); iPhone 17 and 17 Pro (402); Galaxy S25+ and S25 Ultra (412); iPhone Air (420); iPhone 17 Pro Max (440) |
| Tablets, portrait  | 744, 820, 834, 1024, 1032                | iPad mini; iPad and iPad Air 11-inch; iPad Pro 11-inch; iPad Air 13-inch; iPad Pro 13-inch                                                         |
| Tablets, landscape | 1133, 1180, 1210, 1366, 1376             | the same iPads turned sideways                                                                                                                     |
| Laptops            | 1280, 1366, 1440, 1512, 1536, 1728, 1920 | MacBook Air 13-inch (1280); common Windows laptops (1366, 1536, 1920); MacBook Air 15-inch (1440); MacBook Pro 14-inch (1512) and 16-inch (1728)   |

Sources for those widths:

- iPhone, iPad and Galaxy viewports: [ios-resolution.com](https://www.ios-resolution.com/) and [yesviz.com](https://yesviz.com/devices.php).
- MacBook default scaled sizes: [yesviz.com](https://yesviz.com/devices.php).
- Desktop screen-size shares: [StatCounter, November 2026](https://gs.statcounter.com/screen-resolution-stats/desktop/worldwide). 1920 leads at 32%, then 1536, 1366 and 1280.
- Pixel 10 viewports have no published source yet. The 412 px check covers the older Pixel 8 width, and 440 covers the widest verified phone.

## Motion

Motion stays small and uses CSS only. The stickers and cat portraits settle in once on load, the demo figures cross-fade when they change, and the sheet keeps the motion it already has. All of it turns off under `prefers-reduced-motion: reduce`.

## Images

All images are crops of `docs/design/images/readme-hero-cat-crew-scenery.png`, saved once as WebP in `client/src/assets/landing/`:

| File                                   | Source box in the 2172×724 original (x0, y0, x1, y1) | Output                           |
| -------------------------------------- | ---------------------------------------------------- | -------------------------------- |
| `banner-1440.webp`, `banner-2172.webp` | whole image                                          | 1440 and 2172 wide, for `srcset` |
| `scene.webp`                           | 1090, 150, 1760, 650                                 | 1340 wide (2× a 670 px box)      |
| `cat-driver.webp`                      | 855, 200, 1055, 400                                  | 160 square                       |
| `cat-map.webp`                         | 1340, 245, 1540, 445                                 | 160 square                       |
| `cat-bed.webp`                         | 1785, 190, 2005, 410                                 | 160 square                       |
| `sticker-paw.webp`                     | 1205, 2, 1315, 112                                   | 110 square                       |
| `sticker-sun.webp`                     | 1765, 5, 1965, 140                                   | 200×135                          |

These boxes match the mockups the owner approved. The portraits are circles cut with `border-radius`, and the same three files serve the card, the sheet, the phone scene and the stops.

Each image has alt text, or `alt=""` where it sits beside text that says the same thing. The PR records how the crops were made and which image tools were checked.

## Code shape

- `pages/Landing.tsx` and `Landing.module.css` lay out the page.
- The sign-in form moves from `pages/SignIn.tsx` into `components/SignInForm.tsx`, keeping its error copy and autofill attributes. The landing card and the sheet both render it, which leaves the account-features plan one form to extend.
- The phone sheet reuses `components/Sheet.tsx`, which already handles focus, `inert` and Escape.
- `lib/demoTrip.ts` holds the pure demo function and its sample table.
- New colours come only from `tokens.css`. The one new token is `--landing-ground`.

## Tests, written first

- `AuthGate` renders the landing page when signed out and the app when signed in.
- The sign-in form keeps today's behaviour: the error messages for 401, 429 and a network failure, and the autofill attributes.
- The phone sheet opens from "Sign in", holds focus, closes on Escape and returns focus to the button.
- The sheet opens at once when the page was opened at a path other than `/`.
- `demoTrip` returns the expected days, miles and fuel for a few sets of picks, including none.
- The footer links "Kinski Wu" to https://github.com/kinskiwu.

## Left to the builder

- Exact `clamp()` values, shadows and the timing of the settle-in motion.
- The sample miles table. The figures must look plausible for those parks and be labelled as samples.
- Alt text wording. A cat portrait's alt text is the cat's name alone.
