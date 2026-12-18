<img src="docs/design/images/readme-hero-cat-crew-scenery.png" alt="Trailblzrs: two adults and three cats inside a sage-green camper van surrounded by national park scenery" width="100%">

# Trailblzrs

> **Live at [trailblzrs.onrender.com](https://trailblzrs.onrender.com).** Sign-in only: the owner adds each account. The free host sleeps when idle, so a first visit takes about a minute.

A road trip planner for US National Parks. Pick parks, create a trip, and read it one day at a time with weather and fuel cost.

<img src="docs/design/images/readme-trip-devices-dark.webp" alt="One Utah trip on three screens in dark mode. A desktop browser shows Explore sorted by Nearest to me. A tablet shows the Create trip page with Bryce Canyon, Capitol Reef and Arches. A phone shows day 2 at Capitol Reef with the weather." width="100%">

<p align="center">Find parks on any screen, build the trip, then read it day by day.</p>

## Features

### Try it before you sign in

The landing page lets anyone tap through a sample Utah loop, with no account.

<p align="center"><img src="docs/design/images/readme-landing.webp" alt="Phone landing page: the cat crew illustration, the line Pack the van. The cats are coming, and a sample Utah loop." width="270"></p>

### Find parks near you

Explore lists every park as compact rows that load as you scroll. Sort by Nearest to me, or narrow the list with Filters.

<p align="center"><img src="docs/design/images/readme-explore.webp" alt="Two phone screens: Explore sorted by Nearest to me with miles on each park, and the Filters sheet listing states with park counts." width="510"></p>

### Read a park before you pick it

A park opens in a sheet with photos, a description and its campgrounds. Save and Add to trip stay pinned at the bottom.

<p align="center"><img src="docs/design/images/readme-park-sheet.webp" alt="Phone sheet for Zion National Park with a photo, description, location and activities, and Save and Add to trip buttons." width="270"></p>

### Create a trip on one page

Name the trip, order its parks, and set the start, date, driving limit and car. Every change saves as you make it.

<p align="center"><img src="docs/design/images/readme-create-trip.webp" alt="Phone Create trip page for Utah red rock loop with three numbered parks, a Las Vegas start, a date and a Done button." width="270"></p>

### Follow the trip day by day

The Today card opens the trip you are on. Each day shows the drive, the weather and park alerts. Share a trip, export it to GPX or a calendar, and read it offline.

<p align="center"><img src="docs/design/images/readme-day-by-day.webp" alt="Two phone screens: My trips with the Today card for Utah red rock loop, and day 2 at Capitol Reef with a 3 hour 58 minute drive and the forecast." width="510"></p>

### Light and dark

The app follows your system theme, or the light or dark look you pick in the account menu.

<p align="center"><img src="docs/design/images/readme-saved-light-dark.webp" alt="The Saved tab with five hearted parks, shown side by side in light mode and dark mode." width="510"></p>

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

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/kinskiwu/trailblzrs)

The button runs a free Render web service. The [deploy guide](docs/deploy.md) covers the database, keys and first account.

## Documentation

- [Setup, scripts and account commands](docs/setup.md)
- [Deploy your own](docs/deploy.md)
- [API design](docs/api-design.md)
- [Architecture decision records](docs/decisions/)
