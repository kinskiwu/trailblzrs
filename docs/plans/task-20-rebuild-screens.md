# Task 20: rebuild the screens to the sketch

Four pull requests under issue #124, in order. The plan's Task 20 section and `docs/decisions/2026-12-06-sketch-gaps.md` are the source; this file records the choices the plan leaves open.

## Pull requests

1. 20a (#125): decisions in plan, spec and sketch; Stylelint; Vite CSS options; `icons.tsx`, `TabBar`, `PhotoCard`, `CarImage` and the car SVGs. Nothing is wired into screens yet.
2. 20b: Explore (`/`) and Map (`/map`), `TripTray`, `TabBar` replaces `Header` in `App.tsx`.
3. 20c: Plan (`/plan`).
4. 20d: Itinerary (`/trips/:tripId`) and My trips (`/trips`), `tripLabel.ts`, delete `App.css`, the legacy tokens, this file and `Header`.

## Choices

- On phones the tab bar shows on Map and My trips. Explore, Plan and the itinerary end in their own bottom action (tray, "Plan my route", Edit and Share), so it hides there. On desktop it is a top bar everywhere. Explore's header carries Map and My trips buttons so both stay reachable on phones.
- Explore's search narrows the loaded page by name, city or state: the parks API has no text search. The filter button opens a sheet with state, visit date (native date input, today to +7 days) and sort. Adding a park with no visit date opens that sheet.
- Tapping a park card opens a detail sheet with the NPS credit, description, activities and link, because the card shows only the name.
- Explore keeps "Create trip" (save without a route) as a quiet action in the tray beside "Plan trip". In edit mode the tray reads "Save changes" and "Cancel editing" stays.
- Dark surfaces use `--dark` and `--on-dark` tokens, because `--ink` turns light in dark mode.
- Class names in CSS Modules are kebab-case; `camelCaseOnly` exposes them to TypeScript as `camelCase`.
- Explore's second shelf is titled "More parks": "Near your route" would need distance, which the owner dropped.
