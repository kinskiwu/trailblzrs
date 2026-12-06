# 🚞 Trailblzrs - National Park Road Trip Planner

Trailblzrs plans road trips to US National Parks. Pick the parks you want to see, and it lays out the days, the drive and the weather at each stop.

## 🛠️ Tech Stack

- **Frontend**: React, CSS
- **Backend**: Node.js, Express.js
- **Database**: MongoDB
- **External APIs**: National Park Service API, National Weather Service API

## 📁 Project Structure

```
├── client/
│   ├── public/             # Static files
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   ├── contexts/       # React Context providers
│   │   ├── pages/          # Page components
│   │   └── mocks/          # Mock data for testing
│   └── __tests__/          # Frontend tests
├── server/
│   ├── src/
│   │   ├── config/         # Configuration files
│   │   ├── controllers/    # Route handlers
│   │   ├── models/         # MongoDB schemas
│   │   ├── routes/         # API route definitions
│   │   ├── services/       # Business logic
│   │   └── utils/          # Utility functions
│   └── __tests__/          # Backend tests
├── docs/                   # Documentation
├── .github/                # Automation scripts
└── README.md
```

## 🚀 Getting Started

### Prerequisites

- Node.js
- [MongoDB Atlas URI](https://www.mongodb.com/products/platform/atlas-database)
- [National Park Service API key](https://www.nps.gov/subjects/developer/get-started.htm)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/kinskiwu/Trailblzrs.git
   cd Trailblzrs
   ```

2. **Install dependencies**

   **Root directory:**
   ```bash
   npm install
   ```
   **Backend (`server` directory):**
   ```bash
   cd server
   npm install
   ```
   **Frontend (`client` directory):**
   ```bash
   cd ../client
   npm install
   ```
3. **Set up environment variables**

   Create a `.env` file in the `server` directory with the following:
   ```env
   MONGODB_URI=your-mongo_atlas_uri
   NPS_API_KEY=your_nps_api_key
   ```
4. **Start the development environment**

   **In the root directory:**
   ```bash
   npm run dev
   ```
5. **Open your browser**

   Navigate to [`http://localhost:5173`](http://localhost:5173)

## 🔌 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/parks` | GET | Retrieve parks with pagination and filtering options |
| `/api/forecast` | GET | Get weather forecast for a park on a specific date |
| `/api/trips` | POST | Create a new trip |
| `/api/trips/:tripId` | GET | Retrieve a trip by ID |

## 🗯️ Design Notes

- **Park and forecast data are embedded in each trip.** Park details and forecasts change over time, so a saved trip keeps exactly what was shown when it was planned.
- **Parks are cached in MongoDB.** Parks fetched from the NPS API are stored, so repeat browsing does not call NPS again.
- **No Google APIs and free keys only (NPS today; Geoapify for place search once the planner lands).** The planned maps, routing and exports use free, open services.

## 🗺️ Roadmap

- TypeScript on client and server.
- Road-trip planner: start point, round trip or one-way, parks ordered for the least driving under a daily drive limit, a route map and a fuel estimate for your car.
- Weather that helps you decide: rain chance, a "feels like" temperature and a simple rating for each day.
- Edit saved trips and browse past trips.
- Export a trip as a GPX route or a calendar file, or share its link.
- Installable on iPhone and Android, with saved trips readable offline.
- A photo-led, phone-first redesign.

The full plan is in [`docs/superpowers/plans/2026-12-06-finish-trailblzrs.md`](docs/superpowers/plans/2026-12-06-finish-trailblzrs.md).

## 📄 Docs

- [API design](docs/Trailblzrs-Api-Design.md)
- [Product design](docs/superpowers/specs/2026-12-06-finish-trailblzrs-design.md)
