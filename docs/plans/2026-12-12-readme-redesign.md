# README redesign plan (#90)

**Goal:** a quiet README that shows the current app in phone frames and maps the code for a senior developer.

## Global constraints

- Tagline: "A road trip planner for US National Parks." Sub-line: "Pick parks, set how far you'll drive each day, get a day-by-day route with weather and fuel cost."
- No badges, no sales copy, no emoji. Phone captions are the screen names: Explore, Plan, Itinerary.
- The README links no file under `docs/superpowers/`, no `docs/decisions/` record and no `handover.md`.
- Every Mermaid flowchart sets `htmlLabels:false` and a `wrappingWidth` wider than its longest line, and is rendered and checked before commit.
- Sentences stay at 20 words or fewer, in the active voice.

## Task 1: capture the screens

- Run the client and server with `npm run dev`. The owner signs in once as the dev user in the browser pane.
- Seed one trip of three parks with a start point, so Plan and Itinerary show real data.
- Capture at 390 px wide and 2x pixel density: Explore, Plan (filled), Itinerary (a day card with forecast and rating), Map, park detail sheet, My trips.
- Check each capture: no empty states, no error banners, no stale map attribution.

## Task 2: frame the screens

- Draw a generic phone frame in an HTML page in the session scratchpad: rounded bezel, Dynamic Island, status bar, warm off-white background.
- Render with headless Chrome to `docs/design/images/readme-hero.png` (Explore, Plan, Itinerary) and `docs/design/images/readme-more.png` (Map, park detail, My trips).
- Record the planning flow (pick parks, Plan trip, itinerary) for 6 to 8 seconds in the same frame, as `docs/design/images/readme-planning.gif`, under 3 MB.
- Delete `docs/design/images/readme-screens.jpg`.

## Task 3: write the README and setup doc

- `README.md`, in order: name, tagline, sub-line, hero image, "What it does" (offline trips, GPX and calendar export, fuel cost from your car, keyboard access), "More screens" in `<details>`, design notes, engineering notes, "How the code fits together" (request-flow diagram and the five files to read first), "Run it locally" (four commands and a link to `docs/setup.md`), docs links, credits.
- `docs/setup.md`: the current README's environment tables, scripts, user commands, accounts and install steps, unchanged in substance.
- Check every claim in design and engineering notes against the code, and link the file it lives in.

## Verify

- `npm run lint` passes at the repo root.
- Every relative link in `README.md` and `docs/setup.md` resolves to a file.
- The images render on the PR's GitHub file view.
