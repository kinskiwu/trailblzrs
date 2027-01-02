# Setup

## Requirements

You need Node.js 22 or later. CI and Render run Node.js 26. You also need a MongoDB Atlas account, an NPS API key and a Google Cloud billing account. The Google account needs a server key, a browser key and a Map ID.

## Install

```bash
git clone https://github.com/kinskiwu/trailblzrs.git
cd trailblzrs
npm ci
(cd client && npm ci)
(cd server && npm ci)
```

## Environment

Copy the environment template, then fill in the values below:

```bash
cp server/env.example server/.env
```

| Variable                 | Required            | Where to get it                                                                                                                                                                                                                                                                             |
| ------------------------ | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`            | Yes                 | The connection string from [MongoDB Atlas](https://www.mongodb.com/products/platform/atlas-database). Add a database name, such as `app`, after the host and before any `?`. Without one, MongoDB stores your data in a database called `test`. Allow your IP address under Network Access. |
| `NPS_API_KEY`            | Yes                 | The [NPS developer site](https://www.nps.gov/subjects/developer/get-started.htm). The server fetches parks and alerts with it.                                                                                                                                                              |
| `BETTER_AUTH_SECRET`     | Yes                 | A random string of 32 or more characters. Better Auth signs sessions with it. Generate one with `openssl rand -base64 32`.                                                                                                                                                                  |
| `BETTER_AUTH_URL`        | Yes, outside Render | The address the browser uses to reach the server, such as `http://localhost:3000` in development. On Render it defaults to the service's URL.                                                                                                                                               |
| `CLIENT_ORIGIN`          | No                  | The Vite dev origin, such as `http://localhost:5173`. It is the only origin the server allows in development. Production ignores it.                                                                                                                                                        |
| `DEV_USER_PASSWORD`      | No                  | The password `npm run seed:dev` gives the dev user. Without it, that command stops.                                                                                                                                                                                                         |
| `GOOGLE_MAPS_SERVER_KEY` | No                  | Google Maps Platform key for routing and place search. Without it, both answer 503.                                                                                                                                                                                                         |
| `PORT`                   | No                  | The port the server listens on. The default is 3000.                                                                                                                                                                                                                                        |

Put the client values in `client/.env.local`, which git ignores:

| Variable                       | Required | Where to get it                                                                                                    |
| ------------------------------ | -------- | ------------------------------------------------------------------------------------------------------------------ |
| `VITE_GOOGLE_MAPS_BROWSER_KEY` | No       | A Google Maps Platform key limited by HTTP referrer to the Maps JavaScript API. Without it, the map does not draw. |
| `VITE_GOOGLE_MAPS_MAP_ID`      | No       | A Map ID from the Google Cloud console. Without it, the map does not draw.                                         |

These values are for local development. Create a separate Atlas cluster for them, such as `trailblzrs-dev`, and name its database `app`. Production sets its own variables on the host.

The server key stays on the server and never reaches the client. The browser key is public by design, so limit it by HTTP referrer and by API.

## Run

```bash
npm run dev
```

The client runs at [http://localhost:5173](http://localhost:5173). The server runs at [http://localhost:3000](http://localhost:3000).

## Scripts

Run these from the repo root unless noted.

| Command             | What it does                                                                  |
| ------------------- | ----------------------------------------------------------------------------- |
| `npm run dev`       | Starts the client and the server together.                                    |
| `npm run build`     | Builds the client into `client/dist` and compiles the server.                 |
| `npm start`         | Serves the API and the built client from one process on port 3000 by default. |
| `npm run lint`      | Runs ESLint and Stylelint.                                                    |
| `npm run format`    | Formats the code with Prettier.                                               |
| `npm test`          | Runs the tests. Run it inside `client/` or `server/`.                         |
| `npm run typecheck` | Type-checks the code. Run it inside `client/` or `server/`.                   |

The server and client tests need no environment variables.

## Accounts

Trailblzrs is sign-in only. The sign-in screen has no sign-up link, and the server turns sign-up requests down. An admin adds each account with the user commands below.

- **Sessions.** Better Auth signs a person in with an email and a password of 8 to 128 characters. A session lasts 30 days.
- **Trips.** Each trip belongs to the person who saved it. Anyone signed in can open a shared trip link, and only its owner can edit it.
- **Favourites.** Each person keeps their own list of favourite parks.
- **Offline copies.** Offline caches clear on every sign-in, on sign-out, on a change of user and when the server answers 401. If a clear fails or takes over 3 seconds, the app carries on.

## User commands

Run these from `server/`. Each one reads `server/.env` and asks for a password where it needs one. Variables already set in the shell win over `server/.env`. The [deploy guide](deploy.md) shows how to run them against production.

| Command                                              | What it does                                                                                        |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `npm run users:add -- --email <email> --name <name>` | Adds an account and asks for its password twice.                                                    |
| `npm run users:reset-password -- --email <email>`    | Sets a new password for an existing account.                                                        |
| `npm run seed:dev`                                   | Creates or resets the dev user `dev@trailblzrs.test`. It refuses to run when `NODE_ENV=production`. |
| `npm run trips:assign-owner -- --email <email>`      | Gives every trip that has no owner to that account and sets each trip's cover photo.                |
| `npm run catalog:sync`                               | Fetches parks, campgrounds and things to do from the NPS API into MongoDB.                          |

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

## API

Endpoints, request and response shapes, status codes and rate limits are in the [API design](api-design.md).
