import { respond as respondDefault } from './fixtures.mjs';

const PARK_CODES =
  'zion,brca,care,cany,arch,tusk,lake,camo,moja,para,yose,yell,grte,romo';
// DEMO_KEY is the public rate-limited key: https://api.data.gov/docs/developer-manual/
const NPS_PARKS = `https://developer.nps.gov/api/v1/parks?parkCode=${PARK_CODES}&limit=20&api_key=DEMO_KEY`;

const toPark = (nps) => {
  const [image] = nps.images;
  return {
    parkId: nps.parkCode,
    parkCode: nps.parkCode,
    name: nps.fullName,
    state: nps.states.replaceAll(',', ', '),
    states: nps.states.split(','),
    city: nps.addresses.find((address) => address.type === 'Physical')?.city,
    description: nps.description,
    image: image.url,
    imageAlt: image.altText,
    imageCredit: image.credit,
    activities: nps.activities.map((activity) => activity.name),
    topics: nps.topics.map((topic) => topic.name),
    npsLink: nps.url,
    directions: nps.directionsUrl,
    geolocation: { latitude: +nps.latitude, longitude: +nps.longitude },
  };
};

const npsAnswer = await fetch(NPS_PARKS);
if (!npsAnswer.ok) throw new Error(`NPS parks: HTTP ${npsAnswer.status}`);
const PARKS = Object.fromEntries(
  (await npsAnswer.json()).data.map((nps) => [nps.parkCode, toPark(nps)]),
);

const NEAREST = [
  ['tusk', 18],
  ['lake', 46],
  ['camo', 61],
  ['moja', 75],
  ['para', 94],
  ['zion', 120],
  ['brca', 160],
];

const day = (offset) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return date.toLocaleDateString('en-CA');
};

const UTAH = ['zion', 'brca', 'care', 'cany', 'arch'];
const LEGS = [
  [160, 160],
  [95, 72],
  [135, 112],
  [150, 159],
  [40, 30],
  [10, 5],
].map(([driveMinutes, distanceMiles]) => ({ driveMinutes, distanceMiles }));
const START = {
  placeId: 'las-vegas',
  label: 'Las Vegas, NV, USA',
  lat: 36.17,
  lon: -115.14,
};
const END = {
  placeId: 'moab',
  label: 'Moab, UT, USA',
  lat: 38.57,
  lon: -109.55,
};

const detailsOf = (parkId) => {
  const { name, state, npsLink, directions } = PARKS[parkId];
  return { parkId, parkName: name, state, npsLink, directions };
};

const forecastOf = (parkId) => ({
  parkId,
  high: 47,
  low: 29,
  weather: 'Sunny',
  windSpeed: '10 mph',
  humidity: 40,
  precipitationChance: 0,
  icon: 'https://api.weather.gov/icons/land/day/few?size=medium',
});

const VEHICLE = {
  vehicleId: 48904,
  label: '2025 Toyota Sienna 2WD',
  mpg: 36,
  fuelType: 'Regular',
};
const GAS_PRICE = 3.64;

const TRIP = {
  tripId: 'utah5',
  name: 'Utah Mighty Five',
  isOwner: true,
  revision: 0,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
  tripDetails: UTAH.map((parkId, index) => ({
    date: day(index),
    parkDetails: [detailsOf(parkId)],
    forecastDetails: [forecastOf(parkId)],
  })),
  route: {
    startPlaceId: START.placeId,
    endPlaceId: END.placeId,
    roundTrip: false,
    maxDriveHours: 6,
    days: UTAH.map((parkId, index) => ({
      date: day(index),
      parkIds: [parkId],
    })),
  },
  vehicle: { ...VEHICLE, passengers: 4, pricePerGallon: GAS_PRICE },
  feesAndTolls: 35,
};

const ROUTE = {
  start: START,
  end: END,
  roundTrip: false,
  maxDriveHours: 6,
  geometry: [
    [START.lon, START.lat],
    ...UTAH.map((parkId) => {
      const { latitude, longitude } = PARKS[parkId].geolocation;
      return [longitude, latitude];
    }),
    [END.lon, END.lat],
  ],
  days: UTAH.map((parkId, index) => ({
    date: day(index),
    parkIds: [parkId],
    ...LEGS[index],
    longDrive: false,
  })),
  legs: LEGS,
  finalLeg: LEGS.at(-1),
};

const summary = (tripId, name, [from, to], parkIds, parkCount) => ({
  tripId,
  name,
  startDate: day(from),
  endDate: day(to),
  parkCount,
  updatedAt: '2026-12-10T00:00:00.000Z',
  coverImage: PARKS[parkIds[0]].image,
  parkImages: parkIds.map((parkId) => PARKS[parkId].image),
  vehicleLabel: VEHICLE.label,
});

const TRIPS = [
  summary('utah5', 'Utah Mighty Five', [0, 4], UTAH, 5),
  summary(
    'cali',
    'California in a week',
    [10, 16],
    ['yose', 'moja', 'camo'],
    4,
  ),
  summary('tetons', 'Tetons and Yellowstone', [162, 167], ['grte', 'yell'], 3),
  summary('colorado', 'Colorado high country', [188, 194], ['romo'], 4),
];

const alertsFor = (count) =>
  Array.from({ length: count }, (_, index) => ({
    id: `alert-${index}`,
    title: 'Sample alert',
    description: 'Sample',
    category: 'Information',
    url: '',
    lastIndexedDate: '',
  }));

const parksFor = (searchParams) => {
  const ids = searchParams.get('ids')?.split(',');
  if (ids) {
    const parks = ids.map((parkId) => PARKS[parkId]).filter(Boolean);
    return { parks, total: parks.length };
  }
  const parks = NEAREST.map(([parkId, distanceMiles]) => ({
    ...PARKS[parkId],
    distanceMiles,
  }));
  return { parks, total: 475 };
};

const PINS = UTAH.map((parkId) => ({
  parkId,
  name: PARKS[parkId].name,
  lat: PARKS[parkId].geolocation.latitude,
  lon: PARKS[parkId].geolocation.longitude,
}));

const GET_ANSWERS = {
  '/api/me/favorites': () => ['zion', 'brca'],
  '/api/trips': () => ({ trips: TRIPS }),
  '/api/trips/utah5': () => TRIP,
  '/api/trips/utah5/route': () => ({ route: ROUTE }),
  '/api/forecast': (params) => forecastOf(params.get('parkId')),
  '/api/fuel-prices': () => ({ prices: { regular: GAS_PRICE } }),
  [`/api/vehicles/${VEHICLE.vehicleId}`]: () => ({
    vehicle: { ...VEHICLE, bodyType: 'minivan' },
  }),
  '/api/geocode/recent-starts': () => ({ places: [] }),
  '/api/parks': parksFor,
  '/api/parks/pins': () => ({ pins: PINS }),
  '/api/parks/filters': () => ({
    total: 475,
    options: {
      type: [],
      state: [],
      act: [],
      scene: [],
      free: [],
      camp: [],
      pets: [],
      winter: [],
    },
  }),
  '/api/parks/care/alerts': () => ({ alerts: alertsFor(4) }),
  '/api/parks/zion/facilities': () => ({
    restrooms: [],
    visitorCenters: [],
    campgrounds: [],
    campgroundsSyncedAt: null,
    checkedAt: '2026-12-10T00:00:00.000Z',
    stale: false,
    fuelInside: 'unknown',
  }),
};

export const respond = (request, { theme, signedOut }) => {
  const { path, method, searchParams } = request;
  if (path === '/api/auth/get-session' && signedOut)
    return { status: 200, body: null };
  const answer = method === 'GET' && GET_ANSWERS[path];
  return answer
    ? { status: 200, body: { success: true, data: answer(searchParams) } }
    : respondDefault(request, { theme });
};
