<div align="center">

# Trailblzrs

**Road trips to US National Parks, planned in minutes.**

Pick the parks you want to see. Trailblzrs lays out the days, the drive and the weather at every stop.

<img src="docs/design/images/readme-screens.jpg" alt="Trailblzrs screens: Explore, Map, Road trip planner, Itinerary and My trips" width="100%">

</div>

## Features

| Screen        | What it does                                                                                                                |
| ------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **Explore**   | Browse parks by photo, search and filter by state, sort by name or activities, save favourites and add parks to a trip.     |
| **Map**       | See the parks on a map, open a park's card with its alert count, and add it to your trip.                                   |
| **Road trip** | Set a start point, date, round trip or one-way, a daily drive limit and your car. Get the route, drive times and fuel cost. |
| **Itinerary** | Day by day: drive times, forecasts, park alerts, and a note when a drier day is next door.                                  |
| **My trips**  | Your upcoming and past trips with their name, date range, car and the photo of the first park.                              |

Beyond the screens:

- **Your car.** Pick the year, make, model and trim from fueleconomy.gov. Miles per gallon and the national average gas price come from that record.
- **Route planning.** The server orders parks for the least driving and splits them into days under your daily limit.
- **Weather.** Each day shows high, low, feels-like, rain chance and a Great, Okay or Rough rating.
- **Edit and export.** Edit a saved trip, share its link, download a GPX route or add the days to your calendar.
- **Works offline.** Install it as an app. Trips you opened stay readable without a connection. Signing in, signing out, switching users and a rejected session clear the offline copies.
- **Accessible.** Every action works from the keyboard, with visible focus, and text keeps WCAG AA contrast.

## Accounts

Trailblzrs is sign-in only. The sign-in screen has no sign-up link, and the server turns sign-up requests down. A family admin adds each account from the command line, using the [user commands](#user-commands).

- **Sessions.** Better Auth signs a person in with an email and a password of 8 to 128 characters. A session lasts 30 days.
- **Trips.** Each trip belongs to the person who saved it. Anyone signed in can open a shared trip link, and only its owner can edit it.
- **Favourites.** Each person keeps their own list of favourite parks.
- **Offline copies.** Offline caches clear on every sign-in, on sign-out, on a change of user and when the server answers 401. If a clear fails or takes over 3 seconds, the app carries on.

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

You need Node.js 20, a MongoDB Atlas account, an NPS API key and a Google Cloud billing account. The Google account needs a server key, a browser key and a Map ID.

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
| `BETTER_AUTH_SECRET`     | Yes      | A random string of 32 or more characters. Better Auth signs sessions with it. Generate one with `openssl rand -base64 32`.                        |
| `BETTER_AUTH_URL`        | Yes      | The address the browser uses to reach the server, such as `http://localhost:3000` in development.                                                 |
| `CLIENT_ORIGIN`          | No       | The Vite dev origin, such as `http://localhost:5173`. It is the only origin the server allows in development. Production ignores it.              |
| `DEV_USER_PASSWORD`      | No       | The password `npm run seed:dev` gives the dev user. Without it, that command stops.                                                               |
| `GOOGLE_MAPS_SERVER_KEY` | No       | Google Maps Platform key for routing and place search. Without it, both answer 503.                                                               |
| `PORT`                   | No       | The port the server listens on. The default is 3000.                                                                                              |

Put the client values in `client/.env.local`, which git ignores:

| Variable                       | Required | Where to get it                                                                                                    |
| ------------------------------ | -------- | ------------------------------------------------------------------------------------------------------------------ |
| `VITE_GOOGLE_MAPS_BROWSER_KEY` | No       | A Google Maps Platform key limited by HTTP referrer to the Maps JavaScript API. Without it, the map does not draw. |
| `VITE_GOOGLE_MAPS_MAP_ID`      | No       | A Map ID from the Google Cloud console. Without it, the map does not draw.                                         |

The variable names are in `server/env.example`, with no values. These values are for local development. Create a separate Atlas cluster and database for them, such as `trailblzrs-dev`. Production sets its own variables on the host.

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

## User commands

Run these from `server/`. Each one reads `server/.env` and asks for a password where it needs one.

| Command                                              | What it does                                                                                        |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `npm run users:add -- --email <email> --name <name>` | Adds an account and asks for its password twice.                                                    |
| `npm run users:reset-password -- --email <email>`    | Sets a new password for an existing account.                                                        |
| `npm run seed:dev`                                   | Creates or resets the dev user `dev@trailblzrs.test`. It refuses to run when `NODE_ENV=production`. |
| `npm run trips:assign-owner -- --email <email>`      | Gives every trip that has no owner to that account and sets each trip's cover photo.                |

## Project structure

```
client/           React app (components, contexts, pages, queries) and its tests
server/           Express API (routes, controllers, services, models) and its tests
docs/design/      Approved UI sketch and README images
docs/decisions/   Recorded decisions
docs/superpowers/ Product design and implementation plan
```

## API

| Endpoint                                               | Method      | Description                                                               |
| ------------------------------------------------------ | ----------- | ------------------------------------------------------------------------- |
| `/api/health`                                          | GET         | Liveness check. It needs no session.                                      |
| `/api/auth/*`                                          | GET, POST   | Better Auth: sign in, sign out and read the session. It needs no session. |
| `/api/parks`                                           | GET         | Parks, filtered by state or name, by page, or by ids                      |
| `/api/parks/pins`                                      | GET         | A map pin for every matching park                                         |
| `/api/parks/:parkId/alerts`                            | GET         | Current NPS alerts for a park                                             |
| `/api/me/favorites`                                    | GET         | Your favourite park ids                                                   |
| `/api/me/favorites/:parkId`                            | PUT, DELETE | Add or remove a favourite                                                 |
| `/api/forecast`                                        | GET         | Forecast for a park on a date                                             |
| `/api/plan`                                            | POST        | Order parks into days and route them                                      |
| `/api/geocode`                                         | GET         | Search for a place                                                        |
| `/api/geocode/place`                                   | GET         | Look up a place by its Google place ID                                    |
| `/api/geocode/reverse`                                 | GET         | Name the place at a latitude and longitude                                |
| `/api/vehicles/years`, `/makes`, `/models`, `/options` | GET         | Car menus from fueleconomy.gov                                            |
| `/api/vehicles/:id`                                    | GET         | One car's fuel economy and body type                                      |
| `/api/fuel-prices`                                     | GET         | National average gas prices                                               |
| `/api/trips`                                           | GET, POST   | List your trips, create a trip                                            |
| `/api/trips/:tripId`                                   | GET, PUT    | Get any trip, update your own                                             |
| `/api/trips/:tripId/route`                             | GET         | Rebuild a saved trip's route                                              |

Every route except the first two needs a signed-in session.

Request and response shapes, status codes and rate limits are in the [API design](docs/Trailblzrs-Api-Design.md).

## Design notes

- **Each trip keeps what you saw.** Park details and forecasts are embedded in the saved trip, so it shows what was there when you planned it.
- **Parks are stored in MongoDB.** The server loads the catalog from NPS at startup when the collection is empty or out of date. Out of date means over 24 hours old, or rows that lack fields. It reloads the catalog daily. Trips are built from the stored records.
- **A trip's cover photo is the first park of its earliest day.**
- **Favourites are limited.** You can change favourites 30 times a minute, and saving an unknown park returns 404.
- **Accounts own trips.** Trips and favourites live in MongoDB. The client uses no localStorage, sessionStorage or IndexedDB.
- **Two Google keys.** The server key calls routing, place search and reverse lookup. The browser key loads the map. A trip stores Google place IDs and no other Google content.

The plan is in [`docs/superpowers/plans/2026-12-06-finish-trailblzrs.md`](docs/superpowers/plans/2026-12-06-finish-trailblzrs.md). The product design is in [`docs/superpowers/specs/2026-12-06-finish-trailblzrs-design.md`](docs/superpowers/specs/2026-12-06-finish-trailblzrs-design.md).

## Credits

- Park photos and data: [National Park Service](https://www.nps.gov/subjects/developer/).
- Park alerts: [National Park Service](https://www.nps.gov/subjects/developer/).
- Forecasts: [National Weather Service](https://www.weather.gov/documentation/services-web-api).
- Car fuel economy and gas prices: [fueleconomy.gov](https://www.fueleconomy.gov/feg/ws/).
- Maps, routing and place search: [Google Maps Platform](https://mapsplatform.google.com).
