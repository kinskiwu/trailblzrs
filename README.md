<img src="docs/design/images/readme-hero-cat-crew-scenery.png" alt="Trailblzrs: two adults and three cats inside a sage-green camper van surrounded by national park scenery" width="100%">

# Trailblzrs

> **Live at [trailblzrs.onrender.com](https://trailblzrs.onrender.com).** Sign-in only: the owner adds each account. The free host sleeps when idle, so a first visit takes about a minute.

A road trip planner for US National Parks. Pick parks, set a daily driving limit, and get a day-by-day route with weather and fuel cost.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/design/images/readme-trip-devices-dark.webp">
  <img src="docs/design/images/readme-trip-devices-light.webp" alt="One Utah trip on three screens. A desktop browser shows Explore with Arches, Capitol Reef and Bryce Canyon picked. A tablet shows the Plan form starting in Las Vegas. A phone shows day 1 at Bryce Canyon with the weather." width="100%">
</picture>

<p align="center">Pick parks on any screen, set the start and dates, then read the trip day by day.</p>

## Features

- Builds multi-park routes around a daily driving limit.
- Shows forecasts, park alerts and a simple weather rating for each stop.
- Estimates fuel cost from the selected vehicle and current national gas price.
- Saves trips for editing, offline reading and sharing.
- Exports trips to GPX and calendar files.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/design/images/readme-phones-dark.webp">
  <img src="docs/design/images/readme-phones-light.webp" alt="Three phone screens: the filters sheet, the Arches National Park detail, and My trips with two saved trips." width="100%">
</picture>

<p align="center">Filter the parks · Read a park before you pick it · Keep every trip</p>

<details>
<summary><strong>More screens</strong></summary>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/design/images/readme-more-phones-dark.webp">
  <img src="docs/design/images/readme-more-phones-light.webp" alt="Three phone screens: Explore with three parks picked, the trip summary with miles, drive time and fuel cost, and the empty My trips screen with the cat-van." width="100%">
</picture>

</details>

## Built with

| Layer    | Tools                                                                                  |
| -------- | -------------------------------------------------------------------------------------- |
| Client   | TypeScript, React 19, Vite 6, React Router 7, TanStack Query, CSS Modules              |
| Server   | TypeScript, Node.js, Express 5, Better Auth                                            |
| Database | MongoDB with Mongoose 8                                                                |
| Data     | National Park Service, National Weather Service, fueleconomy.gov, Google Maps Platform |
| Tests    | Jest, Testing Library, supertest                                                       |

## Run locally

Install the dependencies and copy the environment templates:

```bash
npm ci
(cd client && npm ci)
(cd server && npm ci)
cp server/env.example server/.env
cp client/.env.example client/.env.local
```

Fill in the environment values described in the [setup guide](docs/setup.md), then start the client and server:

```bash
npm run dev
```

The client runs at [http://localhost:5173](http://localhost:5173). The API runs at [http://localhost:3000](http://localhost:3000).

## Deploy your own

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/kinskiwu/trailblzrs)

The button runs a free Render web service from [`render.yaml`](render.yaml). A copy made from this repository redeploys whenever its `main` changes. To control your own updates, fork the repository and open `https://render.com/deploy?repo=` followed by your fork's URL.

1. Create a free [MongoDB Atlas](https://www.mongodb.com/products/platform/atlas-database) cluster and a database user with a strong password.
2. In Atlas **Network Access**, allow `0.0.0.0/0`. Free Render services have no fixed outbound IP.
3. Get an API key from the [NPS developer site](https://www.nps.gov/subjects/developer/get-started.htm).
4. Optionally, create the Google Maps keys described in the [setup guide](docs/setup.md). Leave them blank to skip routing and the map. Add your `onrender.com` address to the browser key's allowed referrers.
5. Press the button. Paste the Atlas connection string as `MONGODB_URI` and the NPS key as `NPS_API_KEY`.
6. After the first deploy, add your first account from `server/`. Copy `MONGODB_URI`, `NPS_API_KEY` and `BETTER_AUTH_SECRET` from your service's **Environment** page. Put them in a temporary file outside the repository, such as `~/trailblzrs-prod.env`, with your `onrender.com` address. Run `umask 077` first so only you can read the file:

   ```bash
   NODE_ENV='production'
   MONGODB_URI='…'
   NPS_API_KEY='…'
   BETTER_AUTH_SECRET='…'
   BETTER_AUTH_URL='https://….onrender.com'
   ```

   Load the file in a bash or zsh subshell and add the account:

   ```bash
   (set -a && . ~/trailblzrs-prod.env && set +a && npm run users:add -- --email <email> --name <name>)
   ```

   Then delete the file:

   ```bash
   rm ~/trailblzrs-prod.env
   ```

   The values stay out of your shell history. Each variable in the file wins over `server/.env`, and any variable it leaves out comes from `server/.env`. `NODE_ENV='production'` makes `npm run seed:dev` refuse to run. Keep `server/.env` on your development database.

The service uses its `onrender.com` address for sign-in. For a custom domain, set `BETTER_AUTH_URL` to that address. A free service sleeps after 15 minutes idle and takes about a minute to wake.

## Documentation

- [Setup, scripts and account commands](docs/setup.md)
- [API design](docs/Trailblzrs-Api-Design.md)
- [Architecture decision records](docs/decisions/)

## Credits

Park photos, data and alerts come from the [National Park Service](https://www.nps.gov/subjects/developer/). Forecasts come from the [National Weather Service](https://www.weather.gov/documentation/services-web-api). Fuel economy and gas prices come from [fueleconomy.gov](https://www.fueleconomy.gov/feg/ws/). Maps, routing and place search come from [Google Maps Platform](https://mapsplatform.google.com).
