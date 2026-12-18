<img src="docs/design/images/readme-hero-cat-crew-scenery.png" alt="Trailblzrs: two adults and three cats inside a sage-green camper van surrounded by national park scenery" width="100%">

# Trailblzrs

A road trip planner for US National Parks. Pick parks, create a trip, and read it one day at a time with weather and fuel cost.

The app runs at [trailblzrs.onrender.com](https://trailblzrs.onrender.com). The owner adds each account, and the free host can take about a minute to wake up.

<img src="docs/design/images/readme-devices.webp" alt="The app on three screens in dark mode. A desktop browser shows the map of Utah's national parks with the Capitol Reef card open. A tablet shows the Create trip page for Utah Mighty Five with five parks in order and the route from Las Vegas to Moab. A phone shows day 2 of the trip at Bryce Canyon with the drive and the forecast." width="100%">

## Features

- Browse every National Park Service site as photo rows that load as you scroll, or on a map.
- Sort by Nearest to me, and filter by state, type, activities, scenery, camping, dogs, winter visits and free entry.
- Open a park for its photos, alerts, places and campgrounds, and heart it to keep it on the Saved tab.
- Create a trip on one page: order the parks and set the start, end, dates, daily driving limit and car. Every change saves as you make it.
- Read the trip one day at a time: the drive, the forecast and rating, park alerts and fuel cost. The Today card opens the trip you are on.
- Open drives in Google or Apple Maps, share trips, export to GPX or a calendar, and read offline.
- Install it as a PWA on a phone or computer, and pick a light, dark or system look.

<p align="center"><img src="docs/design/images/readme-phones-find.webp" alt="Three phone screens in dark mode: the landing page with the cat crew illustration, Sign in and Take the tour buttons, and a sample Utah loop, Explore sorted by Nearest to me with park photos and miles, and the Zion National Park sheet with a large photo, description and Add to trip button." width="75%"></p>

<p align="center"><img src="docs/design/images/readme-phones-plan.webp" alt="Three phone screens in dark mode: the map of Utah's national parks with the Capitol Reef card open, the Create trip page with five Utah parks in order, and My trips with the Today card for Utah Mighty Five above trip cards with cover photos." width="75%"></p>

## Under the hood

- **Offline-ready PWA.** Workbox caches park photos and opened trips, and a banner offers each new version.
- **Layered server.** Express routers, controllers and services take every dependency through the constructor, so tests pass stubs.
- **Thin client data layer.** TanStack Query hooks call injectable API classes, and filters and sort live in the URL.
- **Typed and tested.** Strict TypeScript on both sides, with 86 Jest test files across the client and server.
- **Checked on every PR.** CI runs lint, type checks, tests and a production build.
- **Careful with Google data.** Trips keep Google place IDs and no other Google content, and the server key stays on the server.
- **Decisions on record.** Key design choices are written up as short [decision records](docs/decisions/).

## Built with

| Layer    | Tools                                                                                  |
| -------- | -------------------------------------------------------------------------------------- |
| Client   | TypeScript, React 19, Vite 8, React Router 8, TanStack Query, CSS Modules              |
| Server   | TypeScript, Node.js, Express 5, Better Auth                                            |
| Database | MongoDB with Mongoose 9                                                                |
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

The [deploy guide](docs/deploy.md) covers hosting your own copy: the database, keys and first account.

## Documentation

- [Setup, scripts and account commands](docs/setup.md)
- [Deploy your own](docs/deploy.md)
- [API design](docs/api-design.md)
- [Architecture decision records](docs/decisions/)
