<div align="center">

# Trailblzrs

A road trip planner for US National Parks.

Pick parks, set how far you'll drive each day, get a day-by-day route with weather and fuel cost.

<img src="docs/design/images/readme-hero.jpg" alt="Three phone screens: Explore, Plan and Itinerary" width="100%">

</div>

## What it does

- **Plans around your limit.** The route splits into days that stay under your daily driving time.
- **Rates each day's weather.** Every stop shows a forecast and a Great, Okay or Rough rating.
- **Costs the drive for your car.** Fuel cost uses your car's fuel economy and the national gas price.
- **Works offline.** Install it as an app, and trips you have opened stay readable without a connection.
- **Exports.** Share a trip link, download a GPX file or add the days to your calendar.

<details>
<summary>More screens</summary>

<br>

<img src="docs/design/images/readme-more.jpg" alt="Three phone screens: Map, park detail and a saved trip" width="100%">

<img src="docs/design/images/readme-planning.gif" alt="Picking parks, planning a five-day California trip and scrolling the itinerary" width="320">

</details>

## Design notes

- **Every state has a design.** Loading, empty, error and offline states each have their own copy.
- **Maps fail gracefully.** If Google Maps cannot load, the app shows its own card instead of a blank map ([`MapLoadBoundary.tsx`](client/src/components/MapLoadBoundary.tsx)).
- **Sheets fit a phone.** Sheets rise from the bottom, cap at 85% of the screen and clear the home indicator ([`Sheet.module.css`](client/src/components/Sheet.module.css)).
- **Weather is actionable.** A rough day suggests a drier day nearby ([`weatherSwaps.ts`](client/src/lib/weatherSwaps.ts)).
- **The URL holds the view.** The state filter, page and sort live in the URL, so back, refresh and shared links keep them.
- **Keyboard first.** Every action works from the keyboard with visible focus, and text keeps WCAG AA contrast.

## Engineering notes

- **One composition root.** [`server/src/index.ts`](server/src/index.ts) builds every real dependency. Services and controllers receive theirs through the constructor, so server tests pass plain stubs.
- **Trips keep what you saw.** A saved trip embeds its park details and forecasts. It shows the trip as planned, at the cost of older forecasts.
- **Google content is not stored.** A trip keeps Google place IDs and the visit order only. The server rebuilds the route when the trip opens, as Google's terms require.
- **Planning runs on the server.** Google Routes picks the visit order. A pure function then splits the legs into days ([`dayPlanner.ts`](server/src/services/dayPlanner.ts)).
- **No browser storage.** The client keeps nothing in localStorage, sessionStorage or IndexedDB. Offline trips live in the service worker's cache, which clears on any change of account.
- **Two scoped keys.** The Google server key never leaves the server. The browser key is limited by HTTP referrer and by API.

## How the code fits together

```mermaid
%%{init: {'theme':'base','flowchart':{'htmlLabels':false,'wrappingWidth':400}}}%%
flowchart LR
  page["Page"] --> hook["Query hook"] --> api["API class"]
  api -->|HTTP| router["Router"] --> controller["Controller"] --> service["Service"]
  service --> mongo[("MongoDB")]
  service --> upstream["NPS, NWS, Google, fueleconomy.gov"]
```

The client reads server data through TanStack Query hooks in [`client/src/queries/`](client/src/queries/). The hooks call API classes, which [`ApiProvider`](client/src/api/ApiProvider.tsx) supplies, so client tests swap them for stubs. The server is Express: a router hands each request to a controller, and the controller calls services.

Read these five files first:

1. [`server/src/index.ts`](server/src/index.ts) builds the real dependencies and starts the server.
2. [`server/src/buildRouters.ts`](server/src/buildRouters.ts) wires services into controllers and controllers into routers.
3. [`server/src/services/tripPlanner.ts`](server/src/services/tripPlanner.ts) turns parks and a start point into a routed, day-by-day plan.
4. [`client/src/api/ApiProvider.tsx`](client/src/api/ApiProvider.tsx) is the seam between the UI and the network.
5. [`client/src/pages/Plan.tsx`](client/src/pages/Plan.tsx) is the planner screen, built from the trip draft and query hooks.

| Layer    | Tools                                                                                  |
| -------- | -------------------------------------------------------------------------------------- |
| Client   | TypeScript, React 19, Vite 6, React Router 7, TanStack Query, CSS Modules              |
| Server   | TypeScript, Node.js, Express 5, Better Auth                                            |
| Database | MongoDB with Mongoose 8                                                                |
| Data     | National Park Service, National Weather Service, fueleconomy.gov, Google Maps Platform |
| Tests    | Jest, Testing Library, supertest                                                       |

## Run it locally

```bash
npm ci && (cd client && npm ci) && (cd server && npm ci)
cp server/env.example server/.env
npm run dev
```

The app runs at [http://localhost:5173](http://localhost:5173). The keys it needs, the scripts and the account commands are in [docs/setup.md](docs/setup.md). The endpoints are in the [API design](docs/Trailblzrs-Api-Design.md).

## Credits

Park photos, data and alerts come from the [National Park Service](https://www.nps.gov/subjects/developer/). Forecasts come from the [National Weather Service](https://www.weather.gov/documentation/services-web-api). Fuel economy and gas prices come from [fueleconomy.gov](https://www.fueleconomy.gov/feg/ws/). Maps, routing and place search come from [Google Maps Platform](https://mapsplatform.google.com).
