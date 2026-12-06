<div align="center">

# Trailblzrs

**Road trips to US National Parks, planned in minutes.**

Pick the parks you want to see. Trailblzrs lays out the days, the drive and the weather at every stop.

<img src="docs/design/images/readme-hero.jpg" alt="Trailblzrs screens: Explore, Map, Road trip planner, Itinerary and My trips" width="100%">

<sub>Design preview: the approved UI the app is being rebuilt to (<a href="docs/design/ui-sketch.html">full sketch</a>).</sub>

</div>

## Screens

| Screen | What it does |
|---|---|
| **Explore** | Browse parks by photo, see the weather at a glance, and add parks to a trip. |
| **Map** | See every park on a map, with your picks numbered in visit order. |
| **Road trip** | Set a start point, round trip or one-way, a daily drive limit and your car; get the route and a fuel estimate. |
| **Itinerary** | Day by day: drive time between stops, weather at each park, park alerts, and tips when a drier day is next door. |
| **My trips** | Upcoming and past trips, readable offline once opened. |

## What works today

- Browse US National Parks with photos and descriptions, filtered by state and sorted by name.
- Pick parks and visit dates within the 7-day forecast window.
- See the National Weather Service forecast for each stop: high, low, conditions and wind.
- Save a trip and reopen it from its link.

The screens above are where the app is headed; the [roadmap](#roadmap) lists what comes next.

## Tech stack

| Layer | Tools |
|---|---|
| Client | React 19, Vite 6, plain CSS |
| Server | Node.js, Express 4 |
| Database | MongoDB (Mongoose 8) |
| Data | National Park Service API, National Weather Service API |
| Tests | Jest, Testing Library, supertest |

## Getting started

You need Node.js, a [MongoDB Atlas](https://www.mongodb.com/products/platform/atlas-database) connection string and an [NPS API key](https://www.nps.gov/subjects/developer/get-started.htm).

```bash
git clone https://github.com/kinskiwu/Trailblzrs.git
cd Trailblzrs
npm install
(cd server && npm install)
(cd client && npm install)
```

Create `server/.env`:

```env
MONGODB_URI=your-mongo_atlas_uri
NPS_API_KEY=your_nps_api_key
GEOAPIFY_API_KEY=your_geoapify_api_key
OSRM_URL=https://router.project-osrm.org
```

`GEOAPIFY_API_KEY` (free key from geoapify.com) enables place search. `OSRM_URL` is optional and defaults to the public OSRM demo server.

Start the client and server together from the repo root, then open [http://localhost:5173](http://localhost:5173):

```bash
npm run dev
```

Run the tests in each package with `npm test`. The server tests mock MongoDB but need `NPS_API_KEY` set in `server/.env`.

## Project structure

```
client/           React app (components, contexts, pages) and its tests
server/           Express API (routes, controllers, services, models) and its tests
docs/design/      Approved UI sketch and README images
docs/superpowers/ Product design and implementation plan
```

## API

| Endpoint | Method | Description |
|---|---|---|
| `/api/parks` | GET | Parks, with pagination and filtering |
| `/api/forecast` | GET | Forecast for a park on a date |
| `/api/trips` | POST | Create a trip |
| `/api/trips/:tripId` | GET | Get a trip by ID |

Full request and response shapes: [API design](docs/Trailblzrs-Api-Design.md).

## Design notes

- **Each trip keeps what you saw.** Park details and forecasts are embedded in the saved trip, so it shows exactly what was there when you planned it.
- **Parks are stored in MongoDB.** Each NPS fetch upserts the parks, and trips are built from the stored records.
- **No Google APIs.** Park data comes from NPS and forecasts from NWS.

## Roadmap

- TypeScript on client and server.
- Road-trip planner: start point, round trip or one-way, parks ordered for the least driving under a daily drive limit, a route map and a fuel estimate for your car.
- Weather that helps you decide: rain chance, a "feels like" temperature and a simple rating for each day.
- Edit saved trips and browse past trips.
- Export a trip as a GPX route or a calendar file, or share its link.
- Installable on iPhone and Android, with saved trips readable offline.
- The photo-led, phone-first redesign shown above.

The full plan is in [`docs/superpowers/plans/2026-12-06-finish-trailblzrs.md`](docs/superpowers/plans/2026-12-06-finish-trailblzrs.md); the product design is in [`docs/superpowers/specs/2026-12-06-finish-trailblzrs-design.md`](docs/superpowers/specs/2026-12-06-finish-trailblzrs-design.md).

## Credits

Park photos and data: [National Park Service](https://www.nps.gov/subjects/developer/). Forecasts: [National Weather Service](https://www.weather.gov/documentation/services-web-api). Map styling in the preview: [OpenFreeMap](https://openfreemap.org) and [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
