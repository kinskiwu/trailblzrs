# Roadies API design

The server is an Express 5 app that serves JSON under `/api`. It stores parks, trips, favourites and accounts in MongoDB. It calls NPS, NWS, fueleconomy.gov and Google Maps Platform.

## Structure

`server/src/app.ts` builds the app from its dependencies. Only `server/src/index.ts` and the scripts in `server/scripts` build real ones.

- **Routers** in `server/src/routes/` map a method and path to a controller method.
- **Controllers** in `server/src/controllers/` validate the request and shape the response.
- **Services** in `server/src/services/` hold the logic and call the upstreams.
- **Models** in `server/src/models/` define the Mongoose schemas.

Every service and controller takes its dependencies through its constructor.

## Conventions

### Auth

Better Auth owns `/api/auth/*`. Auth requests pass through their own JSON parser with a 10 kB limit before Better Auth. Everything else under `/api` except `GET /api/health` goes through `requireSession` (`server/src/middleware/requireSession.ts`).

A request without a valid session cookie gets `401` with the message `Sign in required`. With a session, `res.locals.user` holds `{ userId, name }`.

### Response shape

A success is `{ "success": true, "data": ... }`. A success with no body is `204`. A failure is:

```json
{ "success": false, "message": "Trip not found", "details": null }
```

`details` is a string or `null`. Errors come through `server/src/middleware/errorHandler.ts`. The `401`, the unknown-endpoint `404` and the `429` use the same shape.

| Status | When                                                                                                    | `message`                                                |
| ------ | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| 400    | A parameter or body fails validation.                                                                   | The validation message, such as `Add at least one park`. |
| 401    | The session cookie is missing or expired.                                                               | `Sign in required`                                       |
| 403    | The trip belongs to another user.                                                                       | `Not allowed`                                            |
| 404    | A trip, park, route, place or vehicle does not exist, or the path is not an endpoint.                   | `Trip not found`, `Endpoint not found`                   |
| 410    | The trip is deleted. `details` is `restorable` for its owner on a read.                                 | `Trip was deleted`                                       |
| 412    | A `PUT` carries a stale `revision`: the trip changed since the caller read it.                          | `Trip changed on another device`                         |
| 413    | An auth request body is over 10 kB, or a JSON body on another endpoint is over 100 kB.                  | `Request body too large`                                 |
| 429    | The caller exceeded a rate limit.                                                                       | `Too many requests`                                      |
| 500    | Any other failure. The server logs it and sends no detail.                                              | `Something went wrong`                                   |
| 503    | An upstream is down, the catalog has not synced, or a Google key is missing. `details` names the cause. | `Service unavailable`                                    |

A request body that is not valid JSON gets `400` with `Malformed JSON body`. A request for an unknown path gets `404` with `details` such as `GET /api/nope is not a valid endpoint`.

### Rate limits

Limits are per signed-in user, per minute, with a fixed window (`server/src/middleware/rateLimits.ts`). A response carries the `RateLimit` and `RateLimit-Policy` headers (IETF draft 8). Routes in one row share one counter.

| Routes                                                              | Limit per minute |
| ------------------------------------------------------------------- | ---------------- |
| `GET /api/geocode`, `/api/geocode/place`, `/api/geocode/reverse`    | 60               |
| `POST /api/plan`                                                    | 20               |
| `GET /api/trips/:tripId/route`                                      | 20               |
| `POST /api/trips`, `PUT`, `DELETE`, `POST …/restore` on a trip      | 30               |
| `PUT /api/me/favorites/:parkId`, `DELETE /api/me/favorites/:parkId` | 30               |

Reads of parks, trips, forecasts and vehicles have no limit.

### Cross-origin requests

In production the server serves the built client and sets no CORS headers. In development the server allows the one origin in `CLIENT_ORIGIN`, and Better Auth trusts it.

## Endpoints

### Health

`GET /api/health` needs no session. It returns `200` with `{ "status": "ok" }`, with no `success` or `data` wrapper.

### Auth

The server does not create accounts over HTTP. `POST /api/auth/sign-up/email` answers `400` with the code `EMAIL_PASSWORD_SIGN_UP_DISABLED`. An admin adds accounts with `npm run users:add` (see the README).

| Method | Path                        | Body                                                    | Result                                                                                                                                   |
| ------ | --------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/api/auth/sign-in/email`   | `{ email, password }`                                   | `200` with `{ user, ... }` and a session cookie. `401` for a wrong email or password.                                                    |
| GET    | `/api/auth/get-session`     | none                                                    | `200` with `{ session, user }`, or `null` when signed out.                                                                               |
| POST   | `/api/auth/sign-out`        | none                                                    | `200`, and the server clears the session cookie.                                                                                         |
| POST   | `/api/auth/update-user`     | `{ name }` or `{ theme }`                               | `200`. `theme` is `system`, `light` or `dark`. `name` is 1 to 60 characters after trimming, else `400`. A photo (`image`) answers `400`. |
| POST   | `/api/auth/change-password` | `{ currentPassword, newPassword, revokeOtherSessions }` | `200`. The client sends `revokeOtherSessions: true`.                                                                                     |

Better Auth answers with its own JSON, not the `success` wrapper. A `400` or `413` from the auth body parser does use the wrapper. It serves its other endpoints under the same prefix; the app uses these five. See the [Better Auth docs](https://www.better-auth.com/docs/authentication/email-password).

Passwords are 8 to 128 characters. A session lasts 30 days.

### Parks

The park catalog lives in MongoDB. `ParksCatalog` (`server/src/services/parksCatalog.ts`) loads every park from NPS at boot when the collection is empty or out of date, and when you run `npm run catalog:sync`. A catalog is out of date when its newest row is over 24 hours old or any row lacks `states`, coordinates, `designationGroup`, `entranceFeeMin` or `topics`. Park lists, pins and filter options answer `503` until the first sync finishes.

#### GET /api/parks

Lists parks, by name unless `sort` says otherwise.

| Query   | Type    | Notes                                                                          |
| ------- | ------- | ------------------------------------------------------------------------------ |
| `page`  | integer | Default 1. A value below 1 or not a number becomes 1.                          |
| `limit` | integer | Default 6. The server clamps it to 1 through 24.                               |
| `ids`   | string  | Comma-separated park IDs. When present it replaces the paging and filters.     |
| `sort`  | string  | `name` (default), `activities` (most first) or `nearest`.                      |
| `lat`   | number  | Required with `sort=nearest`: -90 to 90. The server rounds it to 2 decimals.   |
| `lon`   | number  | Required with `sort=nearest`: -180 to 180. The server rounds it to 2 decimals. |

It also takes the [park filters](#park-filters).

With `sort=nearest`, parks come nearest first by straight-line distance, and each park with coordinates carries `distanceMiles`. Parks without coordinates come last. The server never stores or logs `lat` and `lon`.

`200` with `{ "parks": [Park], "total": 63 }`. With `ids`, `200` with `{ "parks": [Park] }` and no `total`; the server leaves out unknown IDs. An `ids` value with no IDs gets `400`.

#### Park filters

`GET /api/parks`, `GET /api/parks/pins` and `GET /api/parks/filters` take the same filters and share one match. A park must satisfy every filter that is present.

| Query    | Type          | Notes                                                                                                                                            |
| -------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `q`      | string        | A case-insensitive match on the park name, over the whole catalog.                                                                               |
| `state`  | list          | Up to 10 two-letter codes, such as `UT,AZ`. Matches a park in any listed state, including states it spans.                                       |
| `type`   | list          | Designation groups, matching any listed group. See the values below.                                                                             |
| `act`    | list          | Up to 8 NPS activity names, such as `Hiking,Stargazing`. A park must offer all of them.                                                          |
| `scene`  | list          | Up to 5 scenery groups, matching a park with any NPS topic in any listed group. See the values below.                                            |
| `free`   | `1`           | Parks whose NPS fee list charges nothing. The list is a signal, so the park's fee page is the source.                                            |
| `camp`   | `any` or `rv` | Parks with at least one NPS campground (`any`), or at least one RV-capable campground (`rv`).                                                    |
| `pets`   | `1`           | Parks where at least half of 5 or more things to do allow pets. Parks without pet data never match.                                              |
| `winter` | `1`           | Parks with winter data that offer a snow activity such as snowshoeing or skiing, or have at least half of 3 or more things to do open in winter. |

- `type` values: `national-park`, `national-monument`, `river-trail`, `memorial-battlefield`, `historic`, `shore-recreation`, `other`. The server derives the group from the NPS designation. Blank or unknown designations are `other`.
- `scene` values: `coast`, `lakes`, `rivers`, `mountains`, `canyons`, `forests`, `caves`, `volcanoes`, `night-sky`.
- An unknown activity matches nothing. The server checks only its shape.

Lists are comma-separated. The server trims values, drops repeats and folds `state`, `type` and `scene` to their canonical case. A single `state=UT` and `state=ut` both work.

`400` names the allowed values for an unknown `state`, `type`, `scene` or `camp`. It also answers a list over its cap, a `free`, `pets` or `winter` other than `1`, and a repeated param.

A `Park` has these fields, plus `_id`, `__v`, `createdAt` and `updatedAt`:

```json
{
  "parkId": "6DA17C86-088E-4B4D-B862-7C1BD5CF236B",
  "parkCode": "yose",
  "image": "https://www.nps.gov/...jpg",
  "imageCredit": "NPS / Photographer",
  "imageAlt": "Granite cliffs above a valley",
  "name": "Yosemite National Park",
  "city": "Yosemite National Park",
  "state": "CA",
  "states": ["CA"],
  "description": "Not just a great valley...",
  "activities": ["Hiking", "Camping"],
  "topics": ["Geology"],
  "designation": "National Park",
  "designationGroup": "national-park",
  "entranceFees": [{ "title": "Entrance - Private Vehicle", "cost": 35 }],
  "entranceFeeMin": 35,
  "npsLink": "https://www.nps.gov/yose",
  "directions": "https://www.nps.gov/yose/planyourvisit/directions.htm",
  "geolocation": { "latitude": 37.84883288, "longitude": -119.5571873 }
}
```

#### GET /api/parks/pins

Lists a map pin for every park that has coordinates and matches the [park filters](#park-filters). It has no paging.

`200` with `{ "pins": [{ "parkId": "...", "name": "...", "lat": 37.84, "lon": -119.55 }] }`, sorted by name.

#### GET /api/parks/filters

Counts the parks behind each filter option, for the same [park filters](#park-filters). `state`, `type`, `scene`, `free`, `camp`, `pets` and `winter` count their options under every other filter and ignore their own. Picking a second state therefore keeps the first state's count. `act` counts under every filter, selected activities included, because a park must offer all of them.

`200` with `{ "total": 23, "options": { "type": [Option], "state": [Option], "act": [Option], "scene": [Option], "free": [Option], "camp": [Option], "pets": [Option], "winter": [Option] } }`. An `Option` is `{ "value": "UT", "label": "Utah", "count": 5 }`.

- `type`, `state` and `scene` list every value, with a count of 0 where no park matches.
- `act` lists each activity that at least one matching park offers, most parks first.
- `free`, `pets` and `winter` each hold one option, with value `1`. `camp` holds `any` and `rv`.
- A park missing its camping, pets or winter data counts toward none of them.
- `total` is the number of parks matching every filter, the same figure `GET /api/parks` returns.

#### GET /api/parks/:parkId/alerts

Lists current NPS alerts for a stored park. The server caches them for 15 minutes per park. When NPS fails, it answers an empty list so the page still renders.

`200` with `{ "alerts": [{ "id", "title", "description", "category", "url", "lastIndexedDate" }] }`. `404` with `Park not found` when the park is not in the catalog.

#### GET /api/parks/:parkId/facilities

Lists a park's visitor centres, restrooms and campgrounds. MongoDB keeps each park's NPS copy for 7 days. A missing or older copy refreshes inside the request. When NPS fails or answers `429`, the stored copy returns with `stale: true`.

`200` with `{ "restrooms": [{ "id", "name", "url"? }], "visitorCenters": [{ "id", "name", "url"?, "lat", "lon" }], "campgrounds": [{ "id", "name", "sites", "toilets", "showers", "water", "cell", "reservationUrl"? }], "campgroundsSyncedAt", "checkedAt", "stale", "fuelInside", "nearestTown"? }`.

- Restrooms are the places under NPS's restroom and toilet amenities, deduplicated by `id` and sorted by `name`.
- Visitor centres are sorted nearest first from the park's coordinates. A centre without coordinates has `lat` and `lon` of `null` and comes last.
- `url` appears only when it is `https` on `www.nps.gov` or `www.recreation.gov`.
- `fuelInside` is `yes`, `no` or `unknown`, read from the owner-reviewed table in `server/src/services/parkFuelNotes.ts` at request time. `nearestTown` appears only with `no`. A park missing from the table, or a copy stored without a park code, answers `unknown`.
- Campgrounds come from the `campgrounds` collection that the catalog sync fills. The service reads them on every request, sorted by `name`, and never copies them into the facilities copy.
- A campground's `sites` is its total site count, or `null`. `toilets`, `showers` and `water` are NPS's own strings, such as `Flush Toilets - year round`, and `cell` is NPS's cell note or `null`. `reservationUrl` appears only when it is `https` on `www.nps.gov` or `www.recreation.gov`.
- `campgroundsSyncedAt` is the park's `enrichedAt.campgrounds`, or `null` when the sync never ran. An empty `campgrounds` with a date means NPS lists none; with `null` it means the data has not loaded.
- `404` with `Park not found` when the park is not in the catalog and no fresh copy is stored.
- `503` with details `Park facilities are unavailable` when NPS fails and nothing is stored.

### Forecast

#### GET /api/forecast

| Query       | Notes                         |
| ----------- | ----------------------------- |
| `parkId`    | Required. A stored park's ID. |
| `visitDate` | Required. `YYYY-MM-DD`.       |

`200` with a `Forecast`. A missing query value gets `400` with `Both parkId and visitDate are required`. An unknown park or a park without coordinates gets `404`. An NWS failure gets `503`. NWS covers about the next 7 days; a date past that gives `null` fields.

```json
{
  "success": true,
  "data": {
    "high": 75,
    "low": 45,
    "weather": "Partly Cloudy",
    "windSpeed": "5 to 10 mph",
    "humidity": 40,
    "precipitationChance": 10,
    "icon": "https://api.weather.gov/icons/land/day/sct?size=medium"
  }
}
```

Every `Forecast` field can be `null`.

### Trips

A trip belongs to the user who saved it. The server copies park details and forecasts into the trip when it saves the trip. A trip stores Google place IDs for its route and no other Google content.

#### Trip body

`POST` and `PUT` take the same body. `PUT` also carries a `revision`, described under [PUT /api/trips/:tripId](#put-apitripstripid):

```json
{
  "name": "Utah loop",
  "parkSelections": [
    { "parkId": "PARK123", "visitDate": "2026-06-01" },
    { "parkId": "PARK456", "visitDate": "2026-06-02" }
  ],
  "route": {
    "startPlaceId": "ChIJ...",
    "endPlaceId": "ChIJ...",
    "roundTrip": false,
    "maxDriveHours": 6,
    "days": [{ "date": "2026-06-01", "parkIds": ["PARK123"] }]
  },
  "vehicle": {
    "vehicleId": 12345,
    "label": "2022 Toyota Sienna",
    "mpg": 36,
    "fuelType": "Regular Gasoline",
    "passengers": 4,
    "pricePerGallon": 3.1
  }
}
```

| Field            | Rule                                                                                                                                                                       |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `parkSelections` | Required. 0 to 30 items, each a stored `parkId` once. A `visitDate` is optional; when sent it is a real `YYYY-MM-DD` date.                                                 |
| `name`           | Optional text of up to 60 characters. Blank text means no name.                                                                                                            |
| `route`          | Optional. `roundTrip` needs `endPlaceId` equal to `startPlaceId`. `maxDriveHours` is 1 to 12. Each day lists only selected parks, and each park appears once in the route. |
| `vehicle`        | Optional. `mpg` 5 to 150, `passengers` 1 to 15, `pricePerGallon` 0 to 20, where 0 means unknown, `vehicleId` a positive integer.                                           |

`POST` ignores a `revision` in the body and stores revision 0. A bad field gets `400` with a message naming it. A `parkId` not in the catalog gets `400` with `Unknown park IDs` and the IDs in `details`.

The server builds the days itself. It groups the selections by date, in date order. Selections without a `visitDate` share one day with no `date` and no forecast. It fetches 4 forecasts at a time and stores a forecast with every field `null` for a park whose forecast fails. It sets `coverImage` to the image of the first park of the earliest day.

#### POST /api/trips

Creates a trip owned by the caller at revision 0. `201` with `{ "tripId": "uuid" }`.

#### PUT /api/trips/:tripId

Replaces a trip the caller owns. It replaces the whole trip: the server clears any `name`, `route` or `vehicle` the body leaves out. The body also needs `revision`, the whole number from the trip's last read, 0 or more; without it the answer is `400`. `200` with `{ "tripId": "uuid", "revision": 4 }`, where `revision` is the new value. `412` with `Trip changed on another device` when another write came first. A trip saved before revisions existed counts as revision 0. `404` with `Trip not found` when no trip has that ID or it was purged. `410` with `Trip was deleted` while the trip is deleted, to every user. `403` with `Not allowed` when another user owns it.

#### DELETE /api/trips/:tripId

Soft-deletes a trip the caller owns. `204` with no body, and `204` again when the trip is already deleted, so a retry is safe. `404` with `Trip not found` when no trip has that ID or it was purged. `403` with `Not allowed` when another user owns it.

A deleted trip stays restorable for 30 days. After that it is purged: every read and write answers `404`. A MongoDB TTL index on `deletedAt` removes the document. If the index is missing, `npx tsx scripts/purgeDeletedTrips.ts` in `server/` removes the leftovers.

#### POST /api/trips/:tripId/restore

Brings back a deleted trip the caller owns. `200` with `{ "tripId": "uuid" }`, also when the trip is live. `404` with `Trip not found` after the purge. `403` with `Not allowed` when another user owns it.

#### GET /api/trips

Lists the caller's trips, most recently updated first. Deleted trips are left out, and so is a trip with no parks, name, route, vehicle or fees that no write has changed since it was created.

| Query   | Notes                                           |
| ------- | ----------------------------------------------- |
| `limit` | Optional whole number. Default 20, at most 100. |

`200` with `{ "trips": [TripSummary] }`:

```json
{
  "tripId": "uuid",
  "name": "Utah loop",
  "coverImage": "https://www.nps.gov/...jpg",
  "vehicleLabel": "Honda Odyssey",
  "startDate": "2026-06-01",
  "endDate": "2026-06-02",
  "parkCount": 2,
  "updatedAt": "2026-12-01T10:00:00.000Z"
}
```

`endDate` is the later of the last park day and the last day of the stored route, so it includes a drive-home day.

The response omits `name`, `coverImage` and `vehicleLabel` when unset. `startDate` and `endDate` are empty strings for a trip with no dated days.

#### GET /api/trips/:tripId

Returns a trip to any signed-in user, so a shared link opens. `404` with `Trip not found` when no trip has that ID or it was purged. `410` with `Trip was deleted` while the trip is deleted: `details` is `restorable` for the owner and `null` for anyone else.

```json
{
  "success": true,
  "data": {
    "tripId": "uuid",
    "name": "Utah loop",
    "coverImage": "https://www.nps.gov/...jpg",
    "ownerName": "Sam",
    "revision": 3,
    "isOwner": true,
    "tripDetails": [
      {
        "date": "2026-06-01",
        "parkDetails": [
          {
            "parkId": "PARK123",
            "parkName": "Zion National Park",
            "state": "UT",
            "npsLink": "https://www.nps.gov/zion",
            "directions": "https://www.nps.gov/zion/planyourvisit/directions.htm"
          }
        ],
        "forecastDetails": [
          {
            "parkId": "PARK123",
            "high": 88,
            "low": 61,
            "weather": "Sunny",
            "windSpeed": "5 mph",
            "humidity": 20,
            "precipitationChance": 0,
            "icon": "https://..."
          }
        ]
      }
    ],
    "route": {
      "startPlaceId": "ChIJ...",
      "endPlaceId": "ChIJ...",
      "roundTrip": false,
      "maxDriveHours": 6,
      "days": []
    },
    "vehicle": {
      "vehicleId": 12345,
      "label": "2022 Toyota Sienna",
      "mpg": 36,
      "fuelType": "Regular Gasoline",
      "passengers": 4,
      "pricePerGallon": 3.1
    },
    "createdAt": "2026-12-01T09:00:00.000Z",
    "updatedAt": "2026-12-01T10:00:00.000Z"
  }
}
```

`revision` is the number to send back with the next `PUT`. `isOwner` is true when the caller owns the trip. The response omits `route`, `vehicle`, `name` and `coverImage` when unset.

#### GET /api/trips/:tripId/route

Rebuilds a saved trip's live route from its stored place IDs and park coordinates. The server stores nothing it returns. The response has `Cache-Control: no-store`.

`200` with `{ "route": TripRoute }`. `410` with `Trip was deleted` while the trip is deleted, as for `GET /api/trips/:tripId`. `404` with `Trip not found` (also after the purge), `Route not found` (trip has no route) or `Park not found` (park no longer exists). `503` when the server has no Google key or Google answers badly. See [TripRoute](#triproute).

### Favourites

A favourite is a park ID the signed-in user saved. The three routes read and write the caller's list only.

| Method | Path                        | Result                                                                                                                                |
| ------ | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/me/favorites`         | `200` with `{ "data": ["PARK123", ...] }`, the park IDs in the order the user saved them.                                             |
| PUT    | `/api/me/favorites/:parkId` | `204`. Saving a park twice changes nothing. `404` with `Park not found` for an unknown park. `400` when the ID is over 64 characters. |
| DELETE | `/api/me/favorites/:parkId` | `204`. Removing a park the user never saved changes nothing. `400` when the ID is over 64 characters.                                 |

`GET` returns the list directly in `data`, not inside an object. `PUT` and `DELETE` share the limit of 30 writes per minute.

### Plan

#### POST /api/plan

Orders parks for the least driving and splits them into days under a daily drive limit. It calls Google Routes.

```json
{
  "start": {
    "placeId": "ChIJ...",
    "label": "Salt Lake City, UT",
    "lat": 40.76,
    "lon": -111.89
  },
  "end": {
    "placeId": "ChIJ...",
    "label": "Denver, CO",
    "lat": 39.74,
    "lon": -104.99
  },
  "roundTrip": false,
  "parkIds": ["PARK123", "PARK456"],
  "startDate": "2026-06-01",
  "maxDriveHours": 6,
  "keepOrder": false
}
```

| Field           | Rule                                                                                                                                    |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `start`, `end`  | A place with `placeId`, `label`, `lat` and `lon`. Send `end` when `roundTrip` is false. The server ignores it when `roundTrip` is true. |
| `parkIds`       | 1 to 25 stored park IDs, each once.                                                                                                     |
| `startDate`     | A real `YYYY-MM-DD` date.                                                                                                               |
| `maxDriveHours` | A number from 1 to 12.                                                                                                                  |
| `keepOrder`     | Optional boolean. When true, the route visits the parks in the order sent instead of the shortest one.                                  |

`200` with a `PlanResult`:

```json
{
  "route": { "...": "a TripRoute" },
  "parkSelections": [{ "parkId": "PARK456", "visitDate": "2026-06-01" }],
  "daysNeeded": 3
}
```

A bad field or an unknown park gets `400`. `503` when the server has no Google key or Google answers badly.

#### TripRoute

```json
{
  "start": {
    "placeId": "ChIJ...",
    "label": "Salt Lake City, UT",
    "lat": 40.76,
    "lon": -111.89
  },
  "end": {
    "placeId": "ChIJ...",
    "label": "Salt Lake City, UT",
    "lat": 40.76,
    "lon": -111.89
  },
  "roundTrip": true,
  "maxDriveHours": 6,
  "days": [
    {
      "date": "2026-06-01",
      "parkIds": ["PARK456"],
      "driveMinutes": 240,
      "distanceMiles": 210,
      "longDrive": false
    }
  ],
  "geometry": [[-111.89, 40.76]]
}
```

`geometry` is a list of `[longitude, latitude]` points along the whole route. `longDrive` is true when a single drive leg that day is over `maxDriveHours`.

### Places

All three need `GOOGLE_MAPS_SERVER_KEY`. Without it they answer `503`. They share the limit of 60 requests per minute.

#### GET /api/geocode

Suggests places as the user types. Use one `sessionToken` for a typing session.

| Query          | Notes                            |
| -------------- | -------------------------------- |
| `q`            | Required, at least 3 characters. |
| `sessionToken` | Required, a UUID v4.             |

`200` with `{ "suggestions": [{ "placeId", "label" }] }`. The list holds at most 5 suggestions, all in the US.

#### GET /api/geocode/place

Resolves a place ID to coordinates.

| Query          | Notes                                              |
| -------------- | -------------------------------------------------- |
| `placeId`      | Required.                                          |
| `sessionToken` | Optional, a UUID v4. Pass the one the search used. |

`200` with `{ "place": { "placeId", "label", "lat", "lon" } }`. `404` with `Place not found` for an unknown ID.

#### GET /api/geocode/reverse

Names the place at a point.

| Query | Notes                  |
| ----- | ---------------------- |
| `lat` | Required, -90 to 90.   |
| `lon` | Required, -180 to 180. |

`200` with `{ "place": { "placeId", "label", "lat", "lon" } }`. `503` when Google finds no place there.

### Vehicles

These routes read fueleconomy.gov and cache the answer on the server.

| Method | Path                                       | Cache    | Result                                                         |
| ------ | ------------------------------------------ | -------- | -------------------------------------------------------------- |
| GET    | `/api/vehicles/years`                      | 7 days   | `{ "items": [{ "text", "value" }] }`                           |
| GET    | `/api/vehicles/makes?year=`                | 7 days   | `{ "items": [...] }`                                           |
| GET    | `/api/vehicles/models?year=&make=`         | 7 days   | `{ "items": [...] }`                                           |
| GET    | `/api/vehicles/options?year=&make=&model=` | 7 days   | `{ "items": [...] }`                                           |
| GET    | `/api/vehicles/:id`                        | 30 days  | `{ "vehicle": VehicleSpec }`                                   |
| GET    | `/api/fuel-prices`                         | 12 hours | `{ "prices": { "regular", "midgrade", "premium", "diesel" } }` |

A missing menu parameter gets `400` with `Query parameters required: ...`. A vehicle ID that is not a positive whole number gets `400`. An unknown vehicle gets `404` with `Vehicle not found`. A fueleconomy.gov failure gets `503`.

```json
{
  "vehicleId": 12345,
  "label": "2022 Toyota Sienna",
  "mpg": 36,
  "cityMpg": 36,
  "highwayMpg": 36,
  "fuelType": "Regular Gasoline",
  "vehicleClass": "Minivan - 2WD",
  "bodyType": "minivan"
}
```

`bodyType` is one of `minivan`, `suv`, `pickup`, `van`, `wagon`, `coupe` or `sedan`. A class that matches no rule becomes `sedan`. Prices are US dollars per gallon.

## Upstreams

| Upstream                     | Used for                                            | Timeout | Credential               |
| ---------------------------- | --------------------------------------------------- | ------- | ------------------------ |
| NPS developer API            | The park catalog sync, park alerts and facilities.  | 8 s     | `NPS_API_KEY`            |
| NWS `api.weather.gov`        | Forecasts. The server sends a Roadies `User-Agent`. | 8 s     | None                     |
| fueleconomy.gov web services | Vehicle menus, vehicle records and fuel prices.     | 8 s     | None                     |
| Google Places (New)          | Place search and place details.                     | 8 s     | `GOOGLE_MAPS_SERVER_KEY` |
| Google Geocoding             | Reverse lookup.                                     | 8 s     | `GOOGLE_MAPS_SERVER_KEY` |
| Google Routes                | Stop order, legs and route geometry.                | 8 s     | `GOOGLE_MAPS_SERVER_KEY` |

The server never sends a key to the client or writes one to a log.
