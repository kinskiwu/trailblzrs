const NPS_IMAGES = 'https://www.nps.gov/common/uploads/structured_data';

const COORDINATES = {
  zion: [37.2982, -113.0263],
  arch: [38.7331, -109.5925],
  yose: [37.8651, -119.5383],
  grca: [36.0544, -112.1401],
  romo: [40.3428, -105.6836],
  acad: [44.35, -68.21],
};

const park = (parkId, name, state, imageFile) => ({
  parkId,
  parkCode: parkId,
  name,
  state,
  image: `${NPS_IMAGES}/${imageFile}.jpg`,
  imageAlt: name,
  activities: ['Hiking', 'Camping'],
  topics: ['Geology'],
  geolocation: {
    latitude: COORDINATES[parkId][0],
    longitude: COORDINATES[parkId][1],
  },
});

export const PARKS = [
  park(
    'zion',
    'Zion National Park',
    'UT',
    '68BFC1AC-BF96-629F-89D261D78F181C64',
  ),
  park(
    'arch',
    'Arches National Park',
    'UT',
    '3C79931C-1DD8-B71B-0BF201E3DB540D04',
  ),
  park(
    'yose',
    'Yosemite National Park',
    'CA',
    '3C84CF74-1DD8-B71B-0B9C7FF83F7C68EB',
  ),
  park(
    'grca',
    'Grand Canyon National Park',
    'AZ',
    '6C7F2214-CE4D-E366-A283BE0F4E65F83B',
  ),
  park(
    'romo',
    'Rocky Mountain National Park',
    'CO',
    '085DF23D-B12F-CD2D-A986EAE0DCC8B633',
  ),
  park(
    'acad',
    'Acadia National Park',
    'ME',
    '5AAEED3A-FE4F-72BF-4C2F4D667A520762',
  ),
];

const imageOf = (parkId) => PARKS.find((p) => p.parkId === parkId).image;

const DAY_MS = 24 * 60 * 60 * 1000;
const inDays = (days) =>
  new Date(Date.now() + days * DAY_MS).toISOString().slice(0, 10);

const trip = (tripId, name, startDate, endDate, parkIds, extras = {}) => ({
  tripId,
  name,
  startDate,
  endDate,
  parkCount: parkIds.length,
  updatedAt: '2026-12-10T00:00:00.000Z',
  coverImage: imageOf(parkIds[0]),
  parkImages: parkIds.slice(0, 5).map(imageOf),
  ...extras,
});

export const TRIPS = [
  trip('now', 'Zion long weekend', inDays(-1), inDays(2), [
    'zion',
    'arch',
    'grca',
  ]),
  trip(
    'utah',
    'Utah Mighty Five',
    inDays(22),
    inDays(26),
    ['zion', 'arch', 'grca', 'yose', 'romo'],
    {
      vehicleLabel: '2025 Toyota Sienna',
    },
  ),
  trip('yose', 'Yosemite weekend', inDays(8), inDays(10), ['yose', 'zion']),
  trip('acadia', 'Acadia solo', inDays(58), inDays(61), ['acad']),
];

const LAS_VEGAS = {
  placeId: 'las-vegas',
  label: 'Las Vegas, NV',
  lat: 36.17,
  lon: -115.14,
};

const UTAH_DAYS = [
  {
    date: inDays(22),
    parkIds: ['zion'],
    driveMinutes: 160,
    distanceMiles: 160,
  },
  {
    date: inDays(23),
    parkIds: ['grca', 'arch'],
    driveMinutes: 285,
    distanceMiles: 296,
  },
  {
    date: inDays(24),
    parkIds: ['romo'],
    driveMinutes: 420,
    distanceMiles: 458,
  },
  { date: inDays(25), parkIds: [], driveMinutes: 470, distanceMiles: 469 },
];

const parkDetailsOf = (parkId) => {
  const { name, state } = PARKS.find((p) => p.parkId === parkId);
  return {
    parkId,
    parkName: name,
    state,
    npsLink: `https://www.nps.gov/${parkId}`,
    directions: `https://www.nps.gov/${parkId}/planyourvisit/directions.htm`,
  };
};

const NO_FORECAST = {
  weather: null,
  windSpeed: null,
  humidity: null,
  precipitationChance: null,
  icon: null,
};

const UTAH_TRIP = {
  tripId: 'utah',
  name: 'Southwest loop',
  tripDetails: UTAH_DAYS.filter((day) => day.parkIds.length).map((day) => ({
    date: day.date,
    parkDetails: day.parkIds.map(parkDetailsOf),
    forecastDetails: day.parkIds.map((parkId) => ({
      parkId,
      high: 52,
      low: 30,
      ...NO_FORECAST,
    })),
  })),
  route: {
    startPlaceId: LAS_VEGAS.placeId,
    endPlaceId: LAS_VEGAS.placeId,
    roundTrip: true,
    maxDriveHours: 6,
    days: UTAH_DAYS.filter((day) => day.parkIds.length).map(
      ({ date, parkIds }) => ({ date, parkIds }),
    ),
  },
  vehicle: {
    label: '2025 Toyota Sienna',
    mpg: 36,
    passengers: 4,
    pricePerGallon: 3.64,
  },
  feesAndTolls: 35,
  isOwner: true,
  revision: 0,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
};

const UTAH_ROUTE = {
  start: LAS_VEGAS,
  end: LAS_VEGAS,
  roundTrip: true,
  maxDriveHours: 6,
  geometry: [
    [-115.14, 36.17],
    [-113.03, 37.3],
    [-112.14, 36.05],
    [-109.59, 38.73],
    [-105.68, 40.34],
    [-115.14, 36.17],
  ],
  days: UTAH_DAYS.slice(0, 3).map((day) => ({
    ...day,
    longDrive: day.driveMinutes > 360,
  })),
  legs: [
    { driveMinutes: 160, distanceMiles: 160 },
    { driveMinutes: 105, distanceMiles: 86 },
    { driveMinutes: 180, distanceMiles: 210 },
    { driveMinutes: 420, distanceMiles: 458 },
    { driveMinutes: 470, distanceMiles: 469 },
  ],
  finalLeg: { driveMinutes: 470, distanceMiles: 469 },
};
UTAH_ROUTE.days[2] = {
  ...UTAH_ROUTE.days[2],
  driveMinutes: 420 + 470,
  distanceMiles: 458 + 469,
  longDrive: true,
};

const ok = (data) => ({ status: 200, body: { success: true, data } });

export const respond = ({ path, method, searchParams }, { theme }) => {
  if (path === '/api/auth/get-session') {
    return {
      status: 200,
      body: { user: { id: 'u1', name: 'Maki', theme }, session: {} },
    };
  }
  if (path === '/api/trips' && method === 'GET') return ok({ trips: TRIPS });
  if (path === '/api/trips/utah') return ok(UTAH_TRIP);
  if (path === '/api/trips/utah/route') return ok({ route: UTAH_ROUTE });
  if (path.endsWith('/alerts')) return ok({ alerts: [] });
  if (path === '/api/parks') {
    const ids = searchParams.get('ids')?.split(',');
    const parks = ids ? PARKS.filter((p) => ids.includes(p.parkId)) : PARKS;
    return ok({ parks, total: parks.length });
  }
  return {
    status: 404,
    body: { success: false, message: `fixture: no ${method} ${path}` },
  };
};
