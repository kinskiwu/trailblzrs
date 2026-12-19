const NPS_IMAGES = 'https://www.nps.gov/common/uploads/structured_data';

const park = (parkId, name, state, imageFile) => ({
  parkId,
  parkCode: parkId,
  name,
  state,
  image: `${NPS_IMAGES}/${imageFile}.jpg`,
  imageAlt: name,
  activities: ['Hiking', 'Camping'],
  topics: ['Geology'],
  geolocation: { latitude: 37.2, longitude: -112.9 },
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

const trip = (tripId, name, startDate, endDate, parkIds, extras = {}) => ({
  tripId,
  name,
  startDate,
  endDate,
  parkCount: parkIds.length,
  updatedAt: '2026-12-10T00:00:00.000Z',
  coverImage: imageOf(parkIds[0]),
  ...extras,
});

export const TRIPS = [
  trip(
    'utah',
    'Utah Mighty Five',
    '2027-01-09',
    '2027-01-13',
    ['zion', 'arch', 'grca', 'yose', 'romo'],
    {
      vehicleLabel: '2025 Toyota Sienna',
    },
  ),
  trip('yose', 'Yosemite weekend', '2026-12-26', '2026-12-28', [
    'yose',
    'zion',
  ]),
  trip('acadia', 'Acadia solo', '2027-02-14', '2027-02-17', ['acad']),
];

const ok = (data) => ({ status: 200, body: { success: true, data } });

export const respond = ({ path, method, searchParams }, { theme }) => {
  if (path === '/api/auth/get-session') {
    return {
      status: 200,
      body: { user: { id: 'u1', name: 'Maki', theme }, session: {} },
    };
  }
  if (path === '/api/trips' && method === 'GET') return ok({ trips: TRIPS });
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
