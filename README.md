<img src="docs/design/images/readme-hero-cat-crew-scenery.png" alt="Trailblzrs: two adults and three cats inside a sage-green camper van surrounded by national park scenery" width="100%">

# Trailblzrs

> **Project status: active development.** Trailblzrs is being actively developed and has not yet been deployed. Features and documentation may change.

A road trip planner for US National Parks. Pick parks, set a daily driving limit, and get a day-by-day route with weather and fuel cost.

## Features

- Builds multi-park routes around a daily driving limit.
- Shows forecasts, park alerts and a simple weather rating for each stop.
- Estimates fuel cost from the selected vehicle and current national gas price.
- Saves trips for editing, offline reading and sharing.
- Exports trips to GPX and calendar files.

<img src="docs/design/images/readme-hero.jpg" alt="Three phone screens: Explore, Plan and Itinerary" width="100%">

<details>
<summary>More views</summary>

<img src="docs/design/images/readme-more.jpg" alt="Three phone screens: Map, Park detail and Trip" width="100%">

</details>

<details>
<summary>Walkthrough</summary>

<img src="docs/design/images/readme-planning.gif" alt="Picking parks, planning a five-day California trip and scrolling the itinerary" width="28%">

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

## Documentation

- [Setup, scripts and account commands](docs/setup.md)
- [API design](docs/Trailblzrs-Api-Design.md)
- [Architecture decision records](docs/decisions/)

## Credits

Park photos, data and alerts come from the [National Park Service](https://www.nps.gov/subjects/developer/). Forecasts come from the [National Weather Service](https://www.weather.gov/documentation/services-web-api). Fuel economy and gas prices come from [fueleconomy.gov](https://www.fueleconomy.gov/feg/ws/). Maps, routing and place search come from [Google Maps Platform](https://mapsplatform.google.com).
