<div align="center">

# Trailblzrs

**Road trips to US National Parks, planned in minutes.**

Pick the parks you want to see. Trailblzrs lays out the days, the drive and the weather at every stop.

<img src="docs/design/images/readme-screens.jpg" alt="Trailblzrs screens: Explore, Map, Road trip planner, Itinerary and My trips" width="100%">

</div>

## Features

| Screen        | What it does                                                                                                                |
| ------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **Explore**   | Browse parks by photo, search and filter by state, sort by name or activities, and add parks to a trip.                     |
| **Map**       | See the parks on a map, open a park's card with its alert count, and add it to your trip.                                   |
| **Road trip** | Set a start point, date, round trip or one-way, a daily drive limit and your car. Get the route, drive times and fuel cost. |
| **Itinerary** | Day by day: drive times, forecasts, park alerts, and a note when a drier day is next door.                                  |
| **My trips**  | Upcoming and past trips with their date range, car and first park photo.                                                    |

Beyond the screens:

- **Your car.** Pick the year, make, model and trim from fueleconomy.gov. Miles per gallon and the national average gas price come from that record.
- **Route planning.** The server orders parks for the least driving and splits them into days under your daily limit.
- **Weather.** Each day shows high, low, feels-like, rain chance and a Great, Okay or Rough rating.
- **Edit and export.** Edit a saved trip, share its link, download a GPX route or add the days to your calendar.
- **Works offline.** Install it as an app. Trips you opened stay readable without a connection.
- **Accessible.** Every action works from the keyboard, with visible focus, and text keeps WCAG AA contrast.

## Install as an app

Trailblzrs is a progressive web app. Open the site in your phone's browser first.

**iPhone or iPad (Safari):**

1. Tap the Share button.
2. Tap **Add to Home Screen**.
3. Tap **Add**.

**Android (Chrome):**

1. Tap the menu (three dots).
2. Tap **Install app** or **Add to Home screen**.
3. Tap **Install**.

The app asks before it updates to a new version.

## Tech stack

| Layer    | Tools                                                                                                 |
| -------- | ----------------------------------------------------------------------------------------------------- |
| Client   | TypeScript, React 19, Vite 6, React Router 7, TanStack Query, CSS Modules, Google Maps JavaScript API |
| Server   | TypeScript, Node.js, Express 5                                                                        |
| Database | MongoDB (Mongoose 8)                                                                                  |
| Data     | National Park Service, National Weather Service, fueleconomy.gov, Google Maps Platform                |
| Tests    | Jest, Testing Library, supertest                                                                      |

## Local setup

You need Node.js 20, a MongoDB Atlas account, an NPS API key and a Google Cloud billing account. The account needs a server key and a browser key.

Install the dependencies:

```bash
git clone https://github.com/kinskiwu/Trailblzrs.git
cd Trailblzrs
npm ci
(cd client && npm ci)
(cd server && npm ci)
```

Copy the environment template, then fill in the values below:

```bash
cp server/env.example server/.env
```

| Variable                 | Required | Where to get it                                                                                                                                   |
| ------------------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`            | Yes      | The connection string from [MongoDB Atlas](https://www.mongodb.com/products/platform/atlas-database). Allow your IP address under Network Access. |
| `NPS_API_KEY`            | Yes      | The [NPS developer site](https://www.nps.gov/subjects/developer/get-started.htm). The server fetches parks and alerts with it.                    |
| `GOOGLE_MAPS_SERVER_KEY` | No       | Google Maps Platform key for routing and place search. Without it, both answer 503.                                                               |

Put the client values in `client/.env.local`, which git ignores:

| Variable                       | Required | Where to get it                                                                                                    |
| ------------------------------ | -------- | ------------------------------------------------------------------------------------------------------------------ |
| `VITE_GOOGLE_MAPS_BROWSER_KEY` | No       | A Google Maps Platform key limited by HTTP referrer to the Maps JavaScript API. Without it, the map does not draw. |
| `VITE_GOOGLE_MAPS_MAP_ID`      | No       | A Map ID from the Google Cloud console. Without it, the map does not draw.                                         |

These values are for local development. Create a separate Atlas cluster and database for them, such as `trailblzrs-dev`. Production sets its own variables on the host.

The server key stays on the server and never reaches the client. The browser key is public by design, so limit it by HTTP referrer and by API.

Start the client and the server together:

```bash
npm run dev
```

The client runs at [http://localhost:5173](http://localhost:5173). The server runs at [http://localhost:3000](http://localhost:3000).

## Scripts

Run these from the repo root unless noted.

| Command             | What it does                                                                                 |
| ------------------- | -------------------------------------------------------------------------------------------- |
| `npm run dev`       | Starts the client on [http://localhost:5173](http://localhost:5173) and the server together. |
| `npm run build`     | Builds the client into `client/dist` and compiles the server.                                |
| `npm start`         | Serves the API and the built client from one process on port 3000 by default.                |
| `npm run lint`      | Runs ESLint and Stylelint.                                                                   |
| `npm run format`    | Formats the code with Prettier.                                                              |
| `npm test`          | Runs the tests. Run it inside `client/` or `server/`.                                        |
| `npm run typecheck` | Type-checks the code. Run it inside `client/` or `server/`.                                  |

The server and client tests need no environment variables.

## Project structure

```
client/           React app (components, contexts, pages, queries) and its tests
server/           Express API (routes, controllers, services, models) and its tests
docs/design/      Approved UI sketch and README images
docs/decisions/   Recorded decisions
docs/superpowers/ Product design and implementation plan
```

## API

| Endpoint                                               | Method    | Description                                |
| ------------------------------------------------------ | --------- | ------------------------------------------ |
| `/api/parks`                                           | GET       | Parks, filtered by state, page or ids      |
| `/api/parks/:parkId/alerts`                            | GET       | Current NPS alerts for a park              |
| `/api/forecast`                                        | GET       | Forecast for a park on a date              |
| `/api/plan`                                            | POST      | Order parks into days and route them       |
| `/api/geocode`                                         | GET       | Search for a place                         |
| `/api/geocode/place`                                   | GET       | Look up a place by its Google place ID     |
| `/api/geocode/reverse`                                 | GET       | Name the place at a latitude and longitude |
| `/api/vehicles/years`, `/makes`, `/models`, `/options` | GET       | Car menus from fueleconomy.gov             |
| `/api/vehicles/:id`                                    | GET       | One car's fuel economy and body type       |
| `/api/fuel-prices`                                     | GET       | National average gas prices                |
| `/api/trips`                                           | GET, POST | List trips, create a trip                  |
| `/api/trips/:tripId`                                   | GET, PUT  | Get or update a trip                       |
| `/api/trips/:tripId/route`                             | GET       | Rebuild a saved trip's route               |

The park and trip request and response shapes are in the [API design](docs/Trailblzrs-Api-Design.md).

## Design notes

- **Each trip keeps what you saw.** Park details and forecasts are embedded in the saved trip, so it shows what was there when you planned it.
- **Parks are stored in MongoDB.** Each NPS fetch upserts the parks, and trips are built from the stored records.
- **No accounts.** Trips live in MongoDB. The client uses no localStorage, sessionStorage or IndexedDB.
- **Two Google keys.** The server key calls routing, place search and reverse lookup. The browser key loads the map. A trip stores Google place IDs and no other Google content.

The plan is in [`docs/superpowers/plans/2026-12-06-finish-trailblzrs.md`](docs/superpowers/plans/2026-12-06-finish-trailblzrs.md). The product design is in [`docs/superpowers/specs/2026-12-06-finish-trailblzrs-design.md`](docs/superpowers/specs/2026-12-06-finish-trailblzrs-design.md).

## Credits

- Park photos and data: [National Park Service](https://www.nps.gov/subjects/developer/).
- Park alerts: [National Park Service](https://www.nps.gov/subjects/developer/).
- Forecasts: [National Weather Service](https://www.weather.gov/documentation/services-web-api).
- Car fuel economy and gas prices: [fueleconomy.gov](https://www.fueleconomy.gov/feg/ws/).
- Maps, routing and place search: [Google Maps Platform](https://mapsplatform.google.com).
