import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { MemoryRouter, useLocation, useNavigate } from 'react-router';
import App from '../src/App';
import { ApiProvider, type Apis } from '../src/api/ApiProvider';
import { TripDraftProvider } from '../src/contexts/TripDraftContext';
import type {
  Forecast,
  ParkAlert,
  ParkSelection,
  StoredRoute,
  Trip,
  TripRoute,
  TripSummary,
  VehicleSettings,
} from '../src/types';
import { mockParks } from '../__mocks__/mockParks';
import { formatDateRange } from '../src/lib/tripLabel';
import {
  newQueryClient,
  stubApis,
  type ApiOverrides,
} from './support/stubApis';

jest.mock('../src/lib/sessionToken', () => ({
  newSessionToken: jest.fn(() => 't1'),
}));

jest.mock('../src/components/TripMap', () => {
  const { createElement } = jest.requireActual('react');
  return {
    __esModule: true,
    default: () => createElement('div', { 'data-testid': 'trip-map' }),
  };
});

const NULL_FORECAST: Forecast = {
  high: null,
  low: null,
  weather: null,
  windSpeed: null,
  humidity: null,
  precipitationChance: null,
  icon: null,
};

const parkDetails = (parkId: string) => ({
  parkId,
  parkName: `Park ${parkId}`,
  state: 'CA',
  npsLink: `https://www.nps.gov/${parkId}`,
  directions: `https://www.nps.gov/${parkId}/directions`,
});

const parkSelections: ParkSelection[] = [
  { parkId: 'a', visitDate: '2026-12-10' },
  { parkId: 'b', visitDate: '2026-12-10' },
  { parkId: 'c', visitDate: '2026-12-11' },
  { parkId: 'd', visitDate: '2026-12-11' },
  { parkId: 'e', visitDate: '2026-12-11' },
];

const DENVER = {
  placeId: 'denver-id',
  label: 'Denver, CO',
  lat: 39.74,
  lon: -104.99,
};

const storedRoute: StoredRoute = {
  startPlaceId: 'denver-id',
  endPlaceId: 'denver-id',
  roundTrip: true,
  maxDriveHours: 6,
  days: [
    { date: '2026-12-10', parkIds: ['a', 'b'] },
    { date: '2026-12-11', parkIds: ['c', 'd', 'e'] },
  ],
};

const liveRoute: TripRoute = {
  start: DENVER,
  end: DENVER,
  roundTrip: true,
  maxDriveHours: 6,
  geometry: [
    [-104.99, 39.74],
    [-105.5, 40.1],
  ],
  days: [
    {
      date: '2026-12-10',
      parkIds: ['a', 'b'],
      driveMinutes: 60,
      distanceMiles: 40,
      longDrive: false,
    },
    {
      date: '2026-12-11',
      parkIds: ['c', 'd', 'e'],
      driveMinutes: 90,
      distanceMiles: 60,
      longDrive: false,
    },
  ],
};

const vehicle: VehicleSettings = {
  vehicleId: 48904,
  label: '2025 Toyota Sienna 2WD',
  mpg: 36,
  fuelType: 'Regular Gasoline',
  passengers: 7,
  pricePerGallon: 3.64,
};

const dayOf = (date: string): Trip['tripDetails'][number] => {
  const ids = parkSelections
    .filter((selection) => selection.visitDate === date)
    .map((selection) => selection.parkId);
  return {
    date,
    parkDetails: ids.map(parkDetails),
    forecastDetails: ids.map((parkId) => ({ parkId, ...NULL_FORECAST })),
  };
};

const savedTrip: Trip = {
  tripId: 'trip-1',
  tripDetails: [dayOf('2026-12-10'), dayOf('2026-12-11')],
  route: storedRoute,
  vehicle,
  isOwner: true,
  ownerName: 'Ana Wu',
  revision: 0,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-02T00:00:00.000Z',
};

const axiosFailure = (
  message: string,
  response?: { status: number; data?: unknown },
) => Object.assign(new Error(message), { isAxiosError: true, response });

const legacyTrip: Trip = {
  ...savedTrip,
  route: {
    days: [
      { date: '2026-12-10', parkIds: ['a', 'b'] },
      { date: '2026-12-11', parkIds: ['c', 'd', 'e'] },
    ],
  },
};

const parkWithCoordinates = (parkId: string) => ({
  ...mockParks[0],
  parkId,
  name: `Park ${parkId}`,
  geolocation: { latitude: 37.5, longitude: -119.5 },
});

const tripsApis = (
  trips: Partial<Apis['trips']> = {},
  parks: Partial<Apis['parks']> = {},
  others: Omit<ApiOverrides, 'trips' | 'parks'> = {},
): Apis =>
  stubApis({
    ...others,
    parks: {
      getParks: jest.fn().mockResolvedValue({ parks: mockParks, pageCount: 1 }),
      ...parks,
    },
    trips: {
      getTrip: jest.fn().mockResolvedValue(savedTrip),
      getTripRoute: jest.fn().mockResolvedValue(liveRoute),
      ...trips,
    },
  });

const LocationStateProbe = () => {
  const { state, search } = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <pre data-testid='location-state'>{JSON.stringify(state)}</pre>
      <output data-testid='location-search'>{search}</output>
      <button onClick={() => navigate(-1)}>history back</button>
    </>
  );
};

const renderAt = (
  path: string,
  apis: Apis,
  queryClient: QueryClient = newQueryClient(),
) =>
  render(
    <QueryClientProvider client={queryClient}>
      <ApiProvider apis={apis}>
        <TripDraftProvider>
          <MemoryRouter initialEntries={[path]}>
            <App />
            <LocationStateProbe />
          </MemoryRouter>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );

const TRIP_TITLE = 'Dec 10 – 11';

const findItineraryTitle = () =>
  screen.findByRole('heading', { name: TRIP_TITLE });

const inDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toLocaleDateString('en-CA');
};

const summary = (
  tripId: string,
  startDate: string,
  endDate: string,
  parkCount: number,
  extras: Partial<TripSummary> = {},
): TripSummary => ({
  tripId,
  startDate,
  endDate,
  parkCount,
  updatedAt: '2026-12-02T00:00:00.000Z',
  ...extras,
});

const readBlob = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.readAsText(blob);
  });

const openShareSheet = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Share' }));
  return within(await screen.findByRole('dialog', { name: 'Share trip' }));
};

describe('Trips integration', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    onlineManager.setOnline(true);
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('bare /trips lists upcoming trips soonest first with the date range, and Past lists the rest', async () => {
    const summaries: TripSummary[] = [
      summary('later', inDays(10), inDays(12), 3),
      summary('sooner', inDays(2), inDays(2), 1),
      summary('done', inDays(-9), inDays(-7), 2),
    ];
    renderAt(
      '/trips',
      tripsApis({ listTrips: jest.fn().mockResolvedValue(summaries) }),
    );

    const links = await within(await screen.findByRole('list')).findAllByRole(
      'link',
    );

    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/trips/sooner',
      '/trips/later',
    ]);
    expect(links[0]).toHaveTextContent('1 park');
    expect(links[1]).toHaveTextContent('3 parks');

    fireEvent.click(screen.getByRole('radio', { name: 'Past' }));

    expect(
      within(screen.getByRole('list'))
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual(['/trips/done']);
  });

  describe('deleting from the trip card', () => {
    const named = summary('desert', inDays(3), inDays(4), 2, {
      name: 'Desert loop',
    });
    const askToDelete = async () =>
      fireEvent.click(
        await screen.findByRole('button', { name: 'Delete Desert loop' }),
      );

    test('the trash button asks first by name, then removes the trip and offers Undo', async () => {
      const deleteTrip = jest.fn().mockResolvedValue(undefined);
      const restoreTrip = jest.fn().mockResolvedValue(undefined);
      renderAt(
        '/trips',
        tripsApis({
          listTrips: jest
            .fn()
            .mockResolvedValueOnce([named])
            .mockResolvedValue([]),
          deleteTrip,
          restoreTrip,
        }),
      );

      await askToDelete();

      expect(deleteTrip).not.toHaveBeenCalled();
      expect(screen.getByText('Delete "Desert loop"?')).toBeVisible();
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

      expect(await screen.findByText(/Deleted "Desert loop"\./)).toBeVisible();
      expect(deleteTrip).toHaveBeenCalledWith('desert');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
      await waitFor(() => expect(restoreTrip).toHaveBeenCalledWith('desert'));
    });

    test.each(['Cancel', 'Close'])('%s keeps the trip', async (dismiss) => {
      const deleteTrip = jest.fn();
      renderAt(
        '/trips',
        tripsApis({
          listTrips: jest.fn().mockResolvedValue([named]),
          deleteTrip,
        }),
      );

      await askToDelete();
      fireEvent.click(screen.getByRole('button', { name: dismiss }));

      expect(deleteTrip).not.toHaveBeenCalled();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: /Desert loop/ }),
      ).toBeInTheDocument();
    });

    test('a failed delete says so and can be retried', async () => {
      const deleteTrip = jest
        .fn()
        .mockRejectedValueOnce(new Error('boom'))
        .mockResolvedValue(undefined);
      renderAt(
        '/trips',
        tripsApis({
          listTrips: jest.fn().mockResolvedValue([named]),
          deleteTrip,
        }),
      );

      await askToDelete();
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

      expect(
        await screen.findByText("Couldn't delete. Try again."),
      ).toBeVisible();
      expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled();
    });
  });

  test('a trip card shows the date range, days until it starts, the stored vehicle and a resized NPS cover photo, with no parks request', async () => {
    const start = inDays(3);
    const trip: Trip = {
      ...savedTrip,
      tripId: 'soon',
      tripDetails: [dayOf('2026-12-10')].map((day) => ({
        ...day,
        date: start,
      })),
    };
    const apis = tripsApis({
      listTrips: jest.fn().mockResolvedValue([
        summary('soon', start, inDays(5), 2, {
          coverImage: 'https://www.nps.gov/common/uploads/a.jpg',
          vehicleLabel: vehicle.label,
        }),
        summary('elsewhere', inDays(8), inDays(9), 1, {
          coverImage: 'https://img.test/b.jpg',
        }),
      ]),
      getTrip: jest.fn().mockResolvedValue(trip),
    });
    renderAt('/trips', apis);

    const card = await screen.findByRole('link', {
      name: new RegExp(formatDateRange(start, inDays(5))),
    });

    expect(card).toHaveTextContent('In 3 days');
    expect(card).not.toHaveTextContent(/\bmi\b/);
    expect(within(card).getByText(vehicle.label)).toBeInTheDocument();
    const photo = card.querySelector('img');
    expect(photo).toHaveAttribute(
      'src',
      'https://www.nps.gov/common/uploads/a.jpg?width=480',
    );
    expect(photo).toHaveAttribute(
      'srcset',
      'https://www.nps.gov/common/uploads/a.jpg?width=480 480w, https://www.nps.gov/common/uploads/a.jpg?width=720 720w',
    );
    expect(photo).toHaveAttribute(
      'sizes',
      '(min-width: 1024px) calc((min(100vw, 1200px) - 64px) / 3), (min-width: 768px) calc((100vw - 52px) / 2), calc(100vw - 40px)',
    );
    const otherPhoto = screen
      .getByRole('link', {
        name: new RegExp(formatDateRange(inDays(8), inDays(9))),
      })
      .querySelector('img');
    expect(otherPhoto).toHaveAttribute('src', 'https://img.test/b.jpg');
    expect(otherPhoto).not.toHaveAttribute('srcset');
    expect(apis.parks.getParksByIds).not.toHaveBeenCalled();
  });

  test('a trip card shows one photo slice per park in route order, and falls back to the cover photo when the trip lists none', async () => {
    const start = inDays(3);
    renderAt(
      '/trips',
      tripsApis({
        listTrips: jest.fn().mockResolvedValue([
          summary('many', start, inDays(5), 3, {
            coverImage: 'https://img.test/a.jpg',
            parkImages: [
              'https://img.test/a.jpg',
              'https://www.nps.gov/common/uploads/b.jpg',
              'https://img.test/c.jpg',
            ],
          }),
          summary('old', inDays(8), inDays(9), 1, {
            coverImage: 'https://img.test/z.jpg',
          }),
        ]),
      }),
    );

    const slices = (
      await screen.findByRole('link', { name: /3 parks/ })
    ).querySelectorAll('img');
    const oldSlices = screen
      .getByRole('link', { name: /1 park/ })
      .querySelectorAll('img');

    expect([...slices].map((slice) => slice.getAttribute('src'))).toEqual([
      'https://img.test/a.jpg',
      'https://www.nps.gov/common/uploads/b.jpg?width=480',
      'https://img.test/c.jpg',
    ]);
    expect([...oldSlices].map((slice) => slice.getAttribute('src'))).toEqual([
      'https://img.test/z.jpg',
    ]);
  });

  test('a trip card is titled with the trip name, else the date range, and shows the dates either way', async () => {
    const start = inDays(3);
    renderAt(
      '/trips',
      tripsApis({
        listTrips: jest
          .fn()
          .mockResolvedValue([
            summary('named', start, inDays(5), 2, { name: 'Utah loop' }),
            summary('plain', inDays(8), inDays(9), 1),
          ]),
      }),
    );
    const named = await screen.findByRole('link', { name: /Utah loop/ });
    expect(within(named).getByRole('heading')).toHaveTextContent('Utah loop');
    expect(named).toHaveTextContent(
      `${formatDateRange(start, inDays(5))} · 2 parks`,
    );
    expect(
      screen.getByRole('link', {
        name: new RegExp(formatDateRange(inDays(8), inDays(9))),
      }),
    ).toBeInTheDocument();
  });

  test('a trip card link is named by its title, relative day, dates, park count and vehicle', async () => {
    renderAt(
      '/trips',
      tripsApis({
        listTrips: jest.fn().mockResolvedValue([
          summary('named', inDays(3), inDays(5), 4, {
            name: 'Utah loop',
            vehicleLabel: vehicle.label,
          }),
          summary('zion', inDays(-20), inDays(-18), 2, {
            name: 'Zion',
            vehicleLabel: vehicle.label,
          }),
          summary('done', inDays(-9), inDays(-7), 1, {
            vehicleLabel: vehicle.label,
          }),
        ]),
      }),
    );

    expect(
      await screen.findByRole('link', {
        name: `Utah loop, in 3 days, ${formatDateRange(inDays(3), inDays(5))}, 4 parks, ${vehicle.label}`,
      }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: 'Past' }));

    expect(
      await screen.findByRole('link', {
        name: `Zion, ${formatDateRange(inDays(-20), inDays(-18))}, 2 parks, ${vehicle.label}`,
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('link', {
        name: `${formatDateRange(inDays(-9), inDays(-7))}, 1 park, ${vehicle.label}`,
      }),
    ).toBeInTheDocument();
  });

  test('the count above the list follows the selected tab', async () => {
    renderAt(
      '/trips',
      tripsApis({
        listTrips: jest
          .fn()
          .mockResolvedValue([
            summary('up-1', inDays(2), inDays(3), 1),
            summary('up-2', inDays(5), inDays(6), 1),
            summary('done', inDays(-9), inDays(-7), 2),
          ]),
      }),
    );
    expect(await screen.findByText('2 trips')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Past' }));
    expect(screen.getByText('1 trip')).toBeInTheDocument();
    expect(screen.queryByText('2 trips')).not.toBeInTheDocument();
  });

  test('a trip card with a stored route shows no miles and never asks for the live route', async () => {
    const start = inDays(3);
    const apis = tripsApis({
      listTrips: jest
        .fn()
        .mockResolvedValue([summary('trip-1', start, inDays(5), 5)]),
    });
    renderAt('/trips', apis);

    const card = await screen.findByRole('link', {
      name: new RegExp(formatDateRange(start, inDays(5))),
    });
    await waitFor(() => expect(apis.trips.getTrip).toHaveBeenCalled());

    expect(card).toHaveTextContent('5 parks');
    expect(card).not.toHaveTextContent(/\bmi\b/);
    expect(apis.trips.getTripRoute).not.toHaveBeenCalled();
  });

  test('bare /trips with no trips invites the first trip, with a link to /parks', async () => {
    renderAt('/trips', tripsApis());

    const heading = await screen.findByText(
      'Your first trip starts with a park.',
    );

    expect(
      screen.getByText("Pick a few places and we'll map the drive."),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Pick parks' })).toHaveAttribute(
      'href',
      '/parks',
    );
    expect(
      heading.parentElement?.querySelector('[data-cat="driver"]'),
    ).not.toBeNull();
  });

  test('with only past trips, Upcoming shows the driver cat and a Pick parks link, and Past shows neither', async () => {
    renderAt(
      '/trips',
      tripsApis({
        listTrips: jest
          .fn()
          .mockResolvedValue([summary('done', inDays(-9), inDays(-7), 2)]),
      }),
    );

    const heading = await screen.findByText('Nothing coming up.');

    expect(screen.getByRole('link', { name: 'Pick parks' })).toHaveAttribute(
      'href',
      '/parks',
    );
    expect(
      heading.parentElement?.querySelector('[data-cat="driver"]'),
    ).not.toBeNull();
    expect(
      screen.queryByText('Your first trip starts with a park.'),
    ).toBeNull();

    fireEvent.click(screen.getByRole('radio', { name: 'Past' }));

    expect(screen.queryByText('Nothing coming up.')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Pick parks' })).toBeNull();
  });

  test('a park with null forecast shows "No forecast yet. Forecasts reach about 7 days ahead."', async () => {
    renderAt('/trips/trip-1?day=1', tripsApis());

    expect(
      (
        await screen.findAllByText(
          'No forecast yet. Forecasts reach about 7 days ahead.',
        )
      ).length,
    ).toBeGreaterThan(0);
  });

  test('a park with a forecast shows rain chance and the NWS icon', async () => {
    const forecast: Forecast = {
      ...NULL_FORECAST,
      high: 60,
      weather: 'Mostly Sunny',
      precipitationChance: 20,
      icon: 'https://api.weather.gov/icons/land/day/few',
    };
    const [firstDay, secondDay] = savedTrip.tripDetails;
    const trip: Trip = {
      ...savedTrip,
      tripDetails: [
        {
          ...firstDay,
          forecastDetails: firstDay.forecastDetails.map((f) => ({
            ...f,
            ...forecast,
          })),
        },
        secondDay,
      ],
    };
    renderAt(
      '/trips/trip-1?day=1',
      tripsApis({ getTrip: jest.fn().mockResolvedValue(trip) }),
    );

    expect((await screen.findAllByText('20% rain')).length).toBe(2);
    expect(screen.getAllByAltText('Mostly Sunny')[0]).toHaveAttribute(
      'src',
      forecast.icon,
    );
    expect(
      within(screen.getByRole('article', { name: 'Park a' })).queryByText(
        'No forecast yet. Forecasts reach about 7 days ahead.',
      ),
    ).not.toBeInTheDocument();
  });

  test('the itinerary title is the trip name, else the date range', async () => {
    renderAt(
      '/trips/trip-1',
      tripsApis({
        getTrip: jest
          .fn()
          .mockResolvedValue({ ...savedTrip, name: 'Utah loop' }),
      }),
    );
    expect(
      await screen.findByRole('heading', { name: 'Utah loop' }),
    ).toBeInTheDocument();
  });

  test('Edit shows only to the owner of the trip', async () => {
    renderAt(
      '/trips/trip-1',
      tripsApis({
        getTrip: jest.fn().mockResolvedValue({
          ...savedTrip,
          isOwner: false,
          ownerName: 'Ben Wu',
        }),
      }),
    );
    await findItineraryTitle();
    await screen.findByRole('button', { name: 'Share' });
    expect(screen.queryByRole('link', { name: 'Edit' })).toBeNull();
  });

  test('the dock holds the Edit link, and the exports sit in the header Share sheet', async () => {
    renderAt(
      '/trips/trip-1',
      tripsApis(
        {},
        {
          getParksByIds: jest
            .fn()
            .mockResolvedValue([parkWithCoordinates('a')]),
        },
      ),
    );

    const dock = await screen.findByRole('region', { name: 'Trip actions' });
    expect(within(dock).getByRole('link', { name: 'Edit' })).toHaveAttribute(
      'href',
      '/trips/trip-1/edit',
    );
    expect(within(dock).queryByRole('button')).toBeNull();

    const sheet = await openShareSheet();
    expect(
      await sheet.findByRole('button', { name: 'Download GPX' }),
    ).toBeInTheDocument();
    expect(
      sheet.getByRole('button', { name: 'Add to calendar' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Google Sheet/)).not.toBeInTheDocument();
  });

  test('Download GPX waits only for the park list, so the file never lacks its waypoints', async () => {
    let resolveParks: (parks: unknown[]) => void = () => {};
    const getParksByIds = jest.fn().mockReturnValue(
      new Promise<unknown[]>((resolve) => {
        resolveParks = resolve;
      }),
    );
    const getTripRoute = jest.fn().mockRejectedValue(new Error('offline'));
    const apis = tripsApis({ getTripRoute });
    apis.parks.getParksByIds = getParksByIds;
    renderAt('/trips/trip-1', apis);

    const sheet = await openShareSheet();
    expect(
      sheet.queryByRole('button', { name: 'Download GPX' }),
    ).not.toBeInTheDocument();

    resolveParks([parkWithCoordinates('a')]);

    expect(
      await sheet.findByRole('button', { name: 'Download GPX' }),
    ).toBeInTheDocument();
  });

  test('the GPX file holds the trip title, start and stops in route order and no track', async () => {
    const blobs: Blob[] = [];
    Object.assign(URL, {
      createObjectURL: (blob: Blob) => blobs.push(blob) && 'blob:gpx',
      revokeObjectURL: jest.fn(),
    });
    jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    const apis = tripsApis(
      {},
      {
        getParksByIds: jest
          .fn()
          .mockResolvedValue([
            parkWithCoordinates('b'),
            parkWithCoordinates('a'),
          ]),
      },
    );
    renderAt('/trips/trip-1', apis);

    const sheet = await openShareSheet();
    fireEvent.click(await sheet.findByRole('button', { name: 'Download GPX' }));

    const gpx = await readBlob(blobs[0]);
    expect(gpx.match(/<name>(.*?)<\/name>/g)).toEqual([
      '<name>Dec 10 – 11</name>',
      '<name>Start: Denver, CO</name>',
      '<name>Park a</name>',
      '<name>Park b</name>',
    ]);
    expect(gpx).not.toContain('<trk');
  });

  test('Download GPX is hidden when the route parks fail to load, so no file lacks its waypoints', async () => {
    const apis = tripsApis();
    apis.parks.getParksByIds = jest
      .fn()
      .mockRejectedValue(new Error('Network Error'));
    renderAt('/trips/trip-1', apis);

    const sheet = await openShareSheet();
    await waitFor(() => expect(apis.parks.getParksByIds).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(
      sheet.queryByRole('button', { name: 'Download GPX' }),
    ).not.toBeInTheDocument();
  });

  test('a trip that loads offline says it is the last copy loaded on this device', async () => {
    onlineManager.setOnline(false);
    renderAt('/trips/trip-1', tripsApis());

    expect(
      await screen.findByText(
        "You're offline. Anything you've opened before still works.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: TRIP_TITLE }),
    ).toBeInTheDocument();
  });

  test('a trip that loads online shows no offline note', async () => {
    renderAt('/trips/trip-1', tripsApis());

    await findItineraryTitle();
    expect(screen.queryByText(/You're offline/)).not.toBeInTheDocument();
  });

  test('a trip never opened on this device says so offline, not an error or a spinner', async () => {
    onlineManager.setOnline(false);
    const getTrip = jest.fn().mockRejectedValue(new Error('Network Error'));
    renderAt('/trips/trip-1', tripsApis({ getTrip }));

    expect(
      await screen.findByText('Not saved on this phone yet'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('status', { name: 'Loading your trip' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Trips' })).toHaveAttribute(
      'href',
      '/trips',
    );
  });

  test('a trip whose request got no response says it was never opened here, even while the browser reports online', async () => {
    const getTrip = jest.fn().mockRejectedValue(axiosFailure('Network Error'));
    renderAt('/trips/trip-1', tripsApis({ getTrip }));

    expect(
      await screen.findByText('Not saved on this phone yet'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Couldn't load/)).not.toBeInTheDocument();
  });

  test('a trip still loading offers a way back to Trips', async () => {
    const getTrip = jest.fn(() => new Promise<Trip>(() => {}));
    renderAt('/trips/trip-1', tripsApis({ getTrip }));

    expect(
      await screen.findByRole('status', { name: 'Loading your trip' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Trips' })).toHaveAttribute(
      'href',
      '/trips',
    );
  });

  test('a trip link that is not found says so plainly, with a way back to Trips', async () => {
    const getTrip = jest
      .fn()
      .mockRejectedValue(
        axiosFailure('Request failed with status code 404', { status: 404 }),
      );
    renderAt('/trips/missing', tripsApis({ getTrip }));

    expect(
      await screen.findByText("We can't find this trip."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Go to My trips' }),
    ).toHaveAttribute('href', '/trips');
    expect(screen.queryByText(/status code/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Try again' }),
    ).not.toBeInTheDocument();
  });

  describe.each([
    [
      'server',
      axiosFailure('Request failed with status code 500', { status: 500 }),
      "Your trips won't load right now",
      "This trip won't load right now",
    ],
    [
      'offline',
      axiosFailure('Network Error'),
      'Not saved on this phone yet',
      'Not saved on this phone yet',
    ],
  ])('a %s failure', (_kind, failure, listNotice, tripNotice) => {
    test('on My trips keeps the page heading, header and account button', async () => {
      const listTrips = jest.fn().mockRejectedValue(failure);
      renderAt('/trips', tripsApis({ listTrips }));

      expect(await screen.findByText(listNotice)).toBeInTheDocument();
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      expect(
        screen.getByRole('heading', { level: 1, name: 'My trips' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Account' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'New trip' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Try again' }),
      ).toBeInTheDocument();
    });

    test('on a trip keeps the page heading, retry and way back', async () => {
      const getTrip = jest.fn().mockRejectedValue(failure);
      renderAt('/trips/trip-1', tripsApis({ getTrip }));

      expect(await screen.findByText(tripNotice)).toBeInTheDocument();
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      expect(
        screen.getByRole('heading', { level: 1, name: 'Your itinerary' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Try again' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: 'Back to Trips' }),
      ).toBeInTheDocument();
    });

    test('on My trips moves focus to the heading once a retry loads the trips', async () => {
      const listTrips = jest
        .fn()
        .mockRejectedValueOnce(failure)
        .mockResolvedValue([]);
      renderAt('/trips', tripsApis({ listTrips }));

      const retry = await screen.findByRole('button', { name: 'Try again' });
      retry.focus();
      fireEvent.click(retry);

      await screen.findByText('Your first trip starts with a park.');
      expect(
        screen.getByRole('heading', { level: 1, name: 'My trips' }),
      ).toHaveFocus();
    });
  });

  test('a trip the server failed to send offers a retry until it loads', async () => {
    const serverError = axiosFailure('Request failed with status code 500', {
      status: 500,
    });
    const getTrip = jest
      .fn()
      .mockRejectedValueOnce(serverError)
      .mockRejectedValueOnce(serverError)
      .mockResolvedValue(savedTrip);
    renderAt('/trips/trip-1', tripsApis({ getTrip }));

    expect(
      await screen.findByText("This trip won't load right now"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/status code/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Trips' })).toHaveAttribute(
      'href',
      '/trips',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => expect(getTrip).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled(),
    );
    expect(
      screen.getByText("This trip won't load right now"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await findItineraryTitle()).toBeInTheDocument();
  });

  describe('prefetching listed trips for offline reading', () => {
    const summaries = (count: number): TripSummary[] =>
      Array.from({ length: count }, (_, i) =>
        summary(`trip-${i + 1}`, inDays(3), inDays(4), 2),
      );

    test('prefetches the first 10 listed trips once, one at a time', async () => {
      const pending = new Map<string, () => void>();
      const getTrip = jest.fn(
        (tripId: string) =>
          new Promise<Trip>((resolve) => {
            pending.set(tripId, () => resolve({ ...savedTrip, tripId }));
          }),
      );
      const settle = (tripId: string) => pending.get(tripId)!();
      const listTrips = jest.fn().mockResolvedValue(summaries(12));
      renderAt('/trips', tripsApis({ getTrip, listTrips }));
      const prefetched = () =>
        getTrip.mock.calls.filter(([tripId]) => Number(tripId.slice(5)) <= 10);

      await waitFor(() => expect(prefetched()).toHaveLength(1));
      expect(prefetched()[0][0]).toBe('trip-1');

      for (let done = 1; done < 10; done += 1) {
        settle(`trip-${done}`);
        await waitFor(() => expect(prefetched()).toHaveLength(done + 1));
        expect(prefetched()[done][0]).toBe(`trip-${done + 1}`);
      }

      settle('trip-10');
      await waitFor(() => expect(getTrip).toHaveBeenCalledTimes(10));
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(prefetched()).toHaveLength(10);
      expect(getTrip).toHaveBeenCalledTimes(10);
    });

    test('a card beyond the prefetched ten shows its vehicle without fetching its trip', async () => {
      const getTrip = jest.fn().mockResolvedValue(savedTrip);
      const listed = summaries(11);
      listed[10] = summary('trip-11', inDays(20), inDays(21), 2, {
        vehicleLabel: vehicle.label,
      });
      renderAt(
        '/trips',
        tripsApis({ getTrip, listTrips: jest.fn().mockResolvedValue(listed) }),
      );

      const cards = await screen.findAllByRole('link', {
        name: /Dec|Jan|Feb|Mar/,
      });
      const card = cards.find(
        (link) => link.getAttribute('href') === '/trips/trip-11',
      )!;

      expect(within(card).getByText(vehicle.label)).toBeInTheDocument();
      await waitFor(() => expect(getTrip).toHaveBeenCalledTimes(10));
      expect(getTrip).not.toHaveBeenCalledWith('trip-11');
    });

    test('does not fetch a listed trip again when the list is shown again', async () => {
      const getTrip = jest.fn().mockResolvedValue(savedTrip);
      const listTrips = jest.fn().mockResolvedValue(summaries(2));
      const apis = tripsApis({ getTrip, listTrips });
      const queryClient = newQueryClient();

      const first = renderAt('/trips', apis, queryClient);
      await waitFor(() => expect(getTrip).toHaveBeenCalledTimes(2));
      first.unmount();

      renderAt('/trips', apis, queryClient);
      await screen.findAllByText(/2 parks/);
      await waitFor(() => expect(listTrips).toHaveBeenCalledTimes(2));
      expect(getTrip).toHaveBeenCalledTimes(2);
    });

    test('waits for the service worker to control the page, so the fetches reach its cache', async () => {
      const serviceWorker = Object.assign(new EventTarget(), {
        controller: null as object | null,
      });
      Object.defineProperty(navigator, 'serviceWorker', {
        value: serviceWorker,
        configurable: true,
      });
      try {
        const getTrip = jest.fn().mockResolvedValue(savedTrip);
        const listTrips = jest.fn().mockResolvedValue(summaries(1));
        renderAt('/trips', tripsApis({ getTrip, listTrips }));

        await screen.findAllByText(/2 parks/);
        expect(getTrip).not.toHaveBeenCalled();

        serviceWorker.controller = {};
        serviceWorker.dispatchEvent(new Event('controllerchange'));

        await waitFor(() => expect(getTrip).toHaveBeenCalledWith('trip-1'));
      } finally {
        Reflect.deleteProperty(navigator, 'serviceWorker');
      }
    });

    test('does not fetch trips while offline', async () => {
      onlineManager.setOnline(false);
      const getTrip = jest.fn().mockResolvedValue(savedTrip);
      const listTrips = jest.fn().mockResolvedValue(summaries(2));
      renderAt('/trips', tripsApis({ getTrip, listTrips }));

      await screen.findAllByText(/2 parks/);
      expect(getTrip).not.toHaveBeenCalled();
    });
  });

  const tripWithForecasts = (
    forecasts: Record<string, Partial<Forecast>>,
    overrides: Partial<Trip> = {},
  ): Trip => ({
    ...savedTrip,
    tripDetails: savedTrip.tripDetails.map((day) => ({
      ...day,
      forecastDetails: day.forecastDetails.map((forecast) => ({
        ...forecast,
        ...forecasts[forecast.parkId],
      })),
    })),
    ...overrides,
  });

  const renderTrip = (
    trip: Trip,
    parks: Partial<Apis['parks']> = {},
    path = '/trips/trip-1?day=1',
  ) =>
    renderAt(
      path,
      tripsApis({ getTrip: jest.fn().mockResolvedValue(trip) }, parks),
    );

  const stepText = (step: HTMLElement) =>
    step.textContent?.replace(/\s+/g, ' ');

  const alert = (id: string, title: string): ParkAlert => ({
    id,
    title,
    description: `${title} details`,
    category: 'Information',
    url: `https://www.nps.gov/alerts/${id}`,
    lastIndexedDate: '2026-12-06',
  });

  test('itinerary shows each park\'s alerts collapsed under "Alerts (n)"', async () => {
    const getAlerts = jest.fn(async (parkId: string) =>
      parkId === 'a'
        ? [alert('1', 'Tioga Road closed'), alert('2', 'Bear activity')]
        : [],
    );
    renderTrip(savedTrip, { getAlerts });

    const alertsToggle = await within(
      await screen.findByRole('article', { name: 'Park a' }),
    ).findByText('Alerts (2)');
    expect(screen.getAllByText(/^Alerts \(/)).toHaveLength(1);
    expect(screen.getByText('Tioga Road closed')).not.toBeVisible();

    fireEvent.click(alertsToggle);

    expect(screen.getByText('Tioga Road closed')).toBeVisible();
    expect(getAlerts).toHaveBeenCalledWith('a');
  });

  test.each([
    { url: '', link: false },
    { url: '   ', link: false },
    { url: 'https://www.nps.gov/alerts/1', link: true },
  ])(
    'an alert with url "$url" shows its title as a link: $link',
    async ({ url, link }) => {
      renderTrip(savedTrip, {
        getAlerts: jest.fn(async (parkId: string) =>
          parkId === 'a' ? [{ ...alert('1', 'Tioga Road closed'), url }] : [],
        ),
      });

      fireEvent.click(await screen.findByText('Alerts (1)'));

      const title = screen.getByText('Tioga Road closed');
      expect(title).toBeVisible();
      const anchor = title.closest('a');
      if (!link) {
        expect(anchor).not.toBeInTheDocument();
        return;
      }
      expect(anchor).toHaveAttribute('href', url);
      expect(anchor).toHaveAttribute('target', '_blank');
      expect(anchor).toHaveAttribute('rel', 'noopener noreferrer');
    },
  );

  test('itinerary renders when the alerts call fails', async () => {
    renderTrip(savedTrip, {
      getAlerts: jest.fn().mockRejectedValue(new Error('NPS down')),
    });

    expect(await findItineraryTitle()).toBeInTheDocument();
    expect(await screen.findByText('Park a')).toBeInTheDocument();
    expect(screen.queryByText(/^Alerts \(/)).not.toBeInTheDocument();
  });

  test('a stop shows high and low, feels like, rain chance and rating, with humidity and wind under Details', async () => {
    renderTrip(
      tripWithForecasts({
        a: {
          high: 90,
          low: 60,
          humidity: 70,
          windSpeed: '5 to 10 mph',
          precipitationChance: 10,
        },
      }),
    );

    expect(await screen.findByText('90° / 60°')).toBeInTheDocument();
    expect(screen.getByText('Feels 106°')).toBeInTheDocument();
    expect(screen.getByText('10% rain')).toBeInTheDocument();
    expect(screen.getByText('Rough day')).toBeInTheDocument();
    expect(screen.getByText('Humidity: 70%')).not.toBeVisible();
    expect(screen.getByText('Wind: 5 to 10 mph')).not.toBeVisible();

    fireEvent.click(
      within(screen.getByRole('article', { name: 'Park a' })).getByText(
        'Details',
      ),
    );

    expect(screen.getByText('Humidity: 70%')).toBeVisible();
  });

  test('a rainy day suggests a drier adjacent day and has no apply action', async () => {
    renderTrip(
      tripWithForecasts({
        a: { precipitationChance: 10 },
        b: { precipitationChance: 10 },
        c: { precipitationChance: 70 },
      }),
      {},
      '/trips/trip-1?day=2',
    );

    expect(
      await screen.findByText(
        'Rain likely on Fri, Dec 11. Park c looks drier on Thu, Dec 10.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /swap|apply|move/i }),
    ).not.toBeInTheDocument();
  });

  test("online, the live route gives each day's drive time, the start label, the totals and the map", async () => {
    const getTripRoute = jest.fn().mockResolvedValue({
      ...liveRoute,
      days: [
        {
          ...liveRoute.days[0],
          driveMinutes: 150,
          distanceMiles: 141.4,
        },
        liveRoute.days[1],
      ],
    });
    const apis = tripsApis({ getTripRoute });
    renderAt('/trips/trip-1?day=1', apis);

    expect(
      await screen.findByText('From Denver, CO · 2 h 30 min · 141 mi'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Whole trip' }));
    expect(await screen.findByTestId('trip-map')).toBeInTheDocument();
    const stats = screen.getByRole('group', { name: 'Trip totals' });
    expect(within(stats).getByText('201')).toBeInTheDocument();
    expect(within(stats).getByText('4 h')).toBeInTheDocument();
    expect(getTripRoute).toHaveBeenCalledWith('trip-1');
  });

  test('a round trip ends with the drive home, and the steps add up to the totals', async () => {
    const getTripRoute = jest.fn().mockResolvedValue({
      ...liveRoute,
      finalLeg: { driveMinutes: 30, distanceMiles: 20 },
    });
    renderAt('/trips/trip-1?day=2', tripsApis({ getTripRoute }));

    const lastDay = await screen.findByRole('region', { name: 'Day 2' });
    const steps = await within(lastDay).findAllByText(/ mi$/);

    expect(steps.map(stepText)).toEqual([
      'From Park b · 1 h · 40 mi',
      'Drive home · 30 min · 20 mi',
    ]);
    expect(lastDay.lastElementChild).toHaveTextContent('Drive home');
    fireEvent.click(screen.getByRole('button', { name: 'Whole trip' }));
    const stats = screen.getByRole('group', { name: 'Trip totals' });
    expect(within(stats).getByText('100')).toBeInTheDocument();
    expect(within(stats).getByText('2 h 30 min')).toBeInTheDocument();
  });

  test.each([
    {
      name: 'a one-way trip drives to its end',
      route: {
        ...liveRoute,
        roundTrip: false,
        end: { ...DENVER, placeId: 'moab-id', label: 'Moab, UT' },
        finalLeg: { driveMinutes: 30, distanceMiles: 20 },
      },
      steps: {
        'Day 2': [
          'From Park b · 1 h · 40 mi',
          'Drive to Moab, UT · 30 min · 20 mi',
        ],
      },
    },
    {
      name: 'a final leg on a day of its own shows its date',
      route: {
        ...liveRoute,
        days: [
          ...liveRoute.days,
          {
            date: '2026-12-12',
            parkIds: [],
            driveMinutes: 30,
            distanceMiles: 20,
            longDrive: false,
          },
        ],
        finalLeg: { driveMinutes: 30, distanceMiles: 20 },
      },
      steps: { 'Day 3': ['Drive home on Sat, Dec 12 · 30 min · 20 mi'] },
    },
    {
      name: 'route dates behind the visit dates still end with the drive home',
      route: {
        ...liveRoute,
        days: [
          { ...liveRoute.days[0]!, date: '2026-12-09' },
          { ...liveRoute.days[1]!, date: '2026-12-10' },
        ],
        finalLeg: { driveMinutes: 30, distanceMiles: 20 },
      },
      steps: {
        'Day 1': ['From Denver, CO · 1 h · 40 mi'],
        'Day 2': ['Drive home · 30 min · 20 mi'],
      },
    },
  ])('$name', async ({ route, steps }) => {
    const apis = tripsApis({
      getTripRoute: jest.fn().mockResolvedValue(route),
    });

    for (const [day, expected] of Object.entries(steps)) {
      const { unmount } = renderAt(`/trips/trip-1?day=${day.slice(4)}`, apis);
      const region = await screen.findByRole('region', { name: day });
      const shown = await within(region).findAllByText(/ mi$/);
      expect(shown.map(stepText)).toEqual(expected);
      unmount();
    }
  });

  test('the cover shows the first park photo, the date range and where the trip starts', async () => {
    const parks = [
      {
        ...mockParks[0],
        parkId: 'a',
        name: 'Park a',
        image: 'https://img.test/a.jpg',
      },
    ];
    renderAt(
      '/trips/trip-1?day=1',
      tripsApis({}, { getParksByIds: jest.fn().mockResolvedValue(parks) }),
    );

    const cover = await screen.findByRole('img', { name: 'Park a' });
    expect(cover).toHaveAttribute('src', 'https://img.test/a.jpg');
    expect(cover).not.toHaveAttribute('srcset');
    expect(
      await screen.findByText('5 parks · from Denver, CO'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Back to My trips' }),
    ).toHaveAttribute('href', '/trips');
  });

  describe('one day, with its park photo', () => {
    const parksWithPhotos = ['a', 'b', 'c', 'd', 'e'].map((parkId) => ({
      ...mockParks[0],
      parkId,
      name: `Park ${parkId}`,
      image: `https://img.test/${parkId}.jpg`,
      geolocation: { latitude: 38.6, longitude: -109.6 },
    }));
    const renderDay = (day: number) =>
      renderAt(
        `/trips/trip-1?day=${day}`,
        tripsApis(
          { getTripRoute: jest.fn().mockResolvedValue(liveRoute) },
          { getParksByIds: jest.fn().mockResolvedValue(parksWithPhotos) },
        ),
      );

    test('the header photo is the first park of the open day, with the day pills over it', async () => {
      renderDay(2);

      const cover = await screen.findByRole('img', { name: 'Park c' });
      expect(cover).toHaveAttribute('src', 'https://img.test/c.jpg');
      expect(
        cover
          .closest('header')
          ?.contains(screen.getByRole('group', { name: 'Days' })),
      ).toBe(true);
    });

    test('on a day that is only the drive home, the header photo is the last park visited', async () => {
      const driveHome = {
        ...liveRoute,
        days: [
          ...liveRoute.days,
          {
            date: '2026-12-12',
            parkIds: [],
            driveMinutes: 30,
            distanceMiles: 20,
            longDrive: false,
          },
        ],
        finalLeg: { driveMinutes: 30, distanceMiles: 20 },
      };
      renderAt(
        '/trips/trip-1?day=3',
        tripsApis(
          { getTripRoute: jest.fn().mockResolvedValue(driveHome) },
          { getParksByIds: jest.fn().mockResolvedValue(parksWithPhotos) },
        ),
      );

      expect(
        await screen.findByRole('img', { name: 'Park e' }),
      ).toHaveAttribute('src', 'https://img.test/e.jpg');
    });

    test('the tapped pill keeps focus when it moves between the whole trip and a day', async () => {
      renderDay(1);
      fireEvent.click(
        await screen.findByRole('button', { name: 'Whole trip' }),
      );

      expect(screen.getByRole('button', { name: 'Whole trip' })).toHaveFocus();

      fireEvent.click(screen.getByRole('button', { name: /^Fri/ }));

      expect(screen.getByRole('button', { name: /^Fri/ })).toHaveFocus();
    });

    test('a day pill in the header leaves the scroll alone, and Next day scrolls to the day', async () => {
      renderDay(1);
      const scroll = Element.prototype.scrollIntoView as jest.Mock;
      const dayTwo = await screen.findByRole('button', { name: /^Fri/ });
      scroll.mockClear();
      fireEvent.click(dayTwo);

      expect(scroll).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: 'Previous day' }));

      expect(scroll).toHaveBeenCalledTimes(1);
    });

    test('the drive reads from the previous stop and holds its map links', async () => {
      renderDay(2);

      const drive = within(
        await screen.findByRole('group', { name: 'Drive from Park b' }),
      );
      expect(
        drive.getByText('From Park b · 1 h 30 min · 60 mi'),
      ).toBeInTheDocument();
      expect(drive.getAllByRole('link')).not.toHaveLength(0);
    });
  });

  test('an NPS cover photo asks nps.gov for widths that fit the cover, starting at the trip card width', async () => {
    const photo = 'https://www.nps.gov/common/uploads/a.jpg';
    const parks = [
      { ...mockParks[0], parkId: 'a', name: 'Park a', image: photo },
    ];
    renderAt(
      '/trips/trip-1?day=1',
      tripsApis({}, { getParksByIds: jest.fn().mockResolvedValue(parks) }),
    );

    const cover = await screen.findByRole('img', { name: 'Park a' });
    expect(cover).toHaveAttribute('src', `${photo}?width=1000`);
    expect(cover).toHaveAttribute(
      'srcset',
      `${photo}?width=1000 1000w, ${photo}?width=1600 1600w, ${photo}?width=2400 2400w`,
    );
    expect(cover).toHaveAttribute('sizes', '(min-width: 1200px) 1200px, 100vw');
  });

  test('an NPS cover photo that fails to load falls back to the trip card widths, largest first, which offline readers may have cached', async () => {
    const photo = 'https://www.nps.gov/common/uploads/a.jpg';
    const parks = [
      { ...mockParks[0], parkId: 'a', name: 'Park a', image: photo },
    ];
    renderAt(
      '/trips/trip-1?day=1',
      tripsApis({}, { getParksByIds: jest.fn().mockResolvedValue(parks) }),
    );

    const cover = await screen.findByRole('img', { name: 'Park a' });
    fireEvent.error(cover);

    expect(cover).not.toHaveAttribute('srcset');
    expect(cover).toHaveAttribute('src', `${photo}?width=720`);

    fireEvent.error(cover);

    expect(cover).toHaveAttribute('src', `${photo}?width=480`);
  });

  test('the stats strip shows miles, driving time and fuel cost from the stored vehicle', async () => {
    renderTrip(savedTrip, {}, '/trips/trip-1?day=all');

    const stats = await screen.findByRole('group', { name: 'Trip totals' });

    expect(within(stats).getByText('100')).toBeInTheDocument();
    expect(within(stats).getByText('miles')).toBeInTheDocument();
    expect(within(stats).getByText('2 h 30 min')).toBeInTheDocument();
    expect(within(stats).getByText('$10')).toBeInTheDocument();
    expect(within(stats).getByText('fuel')).toBeInTheDocument();
  });

  test('the stats strip adds the trip cost when the trip has fees and tolls, and counts fees alone without a car', async () => {
    renderTrip({ ...savedTrip, feesAndTolls: 35 }, {}, '/trips/trip-1?day=all');

    const stats = await screen.findByRole('group', { name: 'Trip totals' });

    expect(within(stats).getByText('$45')).toBeInTheDocument();
    expect(within(stats).getByText('trip cost')).toBeInTheDocument();
    expect(within(stats).queryByText('fuel')).not.toBeInTheDocument();

    cleanup();
    renderTrip(
      { ...savedTrip, vehicle: undefined, feesAndTolls: 35 },
      {},
      '/trips/trip-1?day=all',
    );
    const feesOnly = await screen.findByRole('group', { name: 'Trip totals' });

    expect(within(feesOnly).getByText('$35')).toBeInTheDocument();
    expect(within(feesOnly).getByText('trip cost')).toBeInTheDocument();
  });

  test('online with the route service down: the parks list, no totals and no map', async () => {
    const getTripRoute = jest
      .fn()
      .mockRejectedValue(axiosFailure('Service Unavailable', { status: 503 }));
    renderAt('/trips/trip-1?day=all', tripsApis({ getTripRoute }));

    expect(
      await screen.findByRole('button', {
        name: 'Stop 1: Park a, Day 1, Thu, Dec 10',
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('group', { name: 'Trip totals' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByTestId('trip-map')).not.toBeInTheDocument();
  });

  test('offline: the live route is not requested, and the parks list shows with no map', async () => {
    onlineManager.setOnline(false);
    const apis = tripsApis();
    renderAt('/trips/trip-1?day=all', apis);

    expect(
      await screen.findByRole('button', {
        name: 'Stop 1: Park a, Day 1, Thu, Dec 10',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('trip-map')).not.toBeInTheDocument();
    expect(apis.trips.getTripRoute).not.toHaveBeenCalled();
  });

  test('a trip saved before the migration lists its parks with no map section and asks for no live route', async () => {
    const apis = tripsApis({
      getTrip: jest.fn().mockResolvedValue(legacyTrip),
    });
    renderAt('/trips/trip-1?day=1', apis);

    expect(
      await screen.findByRole('article', { name: 'Park a' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Map and drive times need a connection'),
    ).not.toBeInTheDocument();
    expect(screen.queryByTestId('trip-map')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('group', { name: 'Trip totals' }),
    ).not.toBeInTheDocument();
    expect(apis.trips.getTripRoute).not.toHaveBeenCalled();
  });

  test('a trip saved before the migration opens on the whole trip by default', async () => {
    renderAt(
      '/trips/trip-1',
      tripsApis({ getTrip: jest.fn().mockResolvedValue(legacyTrip) }),
    );

    expect(
      await screen.findByRole('button', { name: 'Whole trip' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('button', { name: /Stop 1: Park a/ }),
    ).toBeInTheDocument();
  });

  test('New trip saves a trip with no parks and opens its page', async () => {
    const createTrip = jest.fn().mockResolvedValue('trip-9');
    renderAt(
      '/trips',
      tripsApis({
        createTrip,
        getTrip: jest.fn().mockResolvedValue({
          ...savedTrip,
          tripId: 'trip-9',
          tripDetails: [],
          route: undefined,
          vehicle: undefined,
        }),
      }),
    );

    fireEvent.click(await screen.findByRole('button', { name: 'New trip' }));

    expect(await screen.findByLabelText('Back to trip')).toHaveAttribute(
      'href',
      '/trips/trip-9',
    );
    expect(createTrip).toHaveBeenCalledWith({ parkSelections: [] });
  });

  test('New trip is off while the device is offline', async () => {
    onlineManager.setOnline(false);
    renderAt('/trips', tripsApis());

    expect(
      await screen.findByRole('button', { name: 'New trip' }),
    ).toBeDisabled();
    onlineManager.setOnline(true);
  });

  test('a trip with no dates and no parks says so, and still links to Edit', async () => {
    renderAt(
      '/trips/trip-1',
      tripsApis({
        getTrip: jest.fn().mockResolvedValue({
          ...savedTrip,
          tripDetails: [],
          route: undefined,
          vehicle: undefined,
        }),
      }),
    );

    expect(
      await screen.findByText('This trip has no parks yet.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute(
      'href',
      '/trips/trip-1/edit',
    );
  });

  describe('one day at a time', () => {
    const FACILITIES = {
      restrooms: [],
      visitorCenters: [],
      campgrounds: [
        {
          id: 'c1',
          name: 'Pine Flat',
          sites: 40,
          toilets: [],
          showers: [],
          water: [],
          cell: null,
        },
      ],
      campgroundsSyncedAt: '2026-12-01T00:00:00.000Z',
      checkedAt: '2026-12-01T00:00:00.000Z',
      stale: false,
      fuelInside: 'unknown',
    };

    const tripAround = (firstOffset: number): Trip => ({
      ...savedTrip,
      tripDetails: ['a', 'c', 'd'].map((parkId, index) => ({
        date: inDays(firstOffset + index),
        parkDetails: [parkDetails(parkId)],
        forecastDetails: [{ parkId, ...NULL_FORECAST }],
      })),
      route: undefined,
    });

    const dayRegionName = (name: string) =>
      screen.findByRole('region', { name });

    test('a trip shows one day with a strip, Previous and Next day, and keeps the day in the URL', async () => {
      renderAt('/trips/trip-1?day=1', tripsApis());

      expect(await dayRegionName('Day 1')).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Day 2' })).toBeNull();
      const strip = within(screen.getByRole('group', { name: 'Days' }));
      expect(
        strip.getByRole('button', { name: 'Whole trip' }),
      ).toBeInTheDocument();
      expect(strip.getByRole('button', { name: 'Thu 10' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(
        screen.getByRole('button', { name: 'Previous day' }),
      ).toBeDisabled();

      fireEvent.click(screen.getByRole('button', { name: 'Next day' }));

      expect(await dayRegionName('Day 2')).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Day 1' })).toBeNull();
      expect(screen.getByTestId('location-search')).toHaveTextContent('?day=2');
      expect(screen.getByRole('button', { name: 'Next day' })).toBeDisabled();

      fireEvent.click(screen.getByRole('button', { name: 'Thu 10' }));

      expect(await dayRegionName('Day 1')).toBeInTheDocument();
    });

    test('opening a trip with ?day=2 shows that day', async () => {
      renderAt('/trips/trip-1?day=2', tripsApis());

      expect(await dayRegionName('Day 2')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Fri 11' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });

    test.each([
      { name: 'in progress', firstOffset: -1 },
      { name: 'still to start', firstOffset: 3 },
      { name: 'finished', firstOffset: -9 },
    ])('a trip $name opens on the whole trip', async ({ firstOffset }) => {
      renderAt(
        '/trips/trip-1',
        tripsApis({
          getTrip: jest.fn().mockResolvedValue(tripAround(firstOffset)),
        }),
      );

      expect(
        await screen.findByRole('button', { name: 'Whole trip' }),
      ).toHaveAttribute('aria-pressed', 'true');
      expect(screen.queryByRole('region', { name: /^Day / })).toBeNull();
    });

    test('?day=today opens the day the trip is on', async () => {
      renderAt(
        '/trips/trip-1?day=today',
        tripsApis({
          getTrip: jest.fn().mockResolvedValue(tripAround(-1)),
        }),
      );

      expect(await dayRegionName('Day 2')).toBeInTheDocument();
    });

    describe('the whole trip, map first', () => {
      const route: TripRoute = {
        ...liveRoute,
        days: [
          { ...liveRoute.days[0]!, driveMinutes: 60, distanceMiles: 40 },
          { ...liveRoute.days[1]!, driveMinutes: 120, distanceMiles: 80 },
        ],
        finalLeg: { driveMinutes: 30, distanceMiles: 20 },
      };
      const parksWithPhotos = ['a', 'b', 'c', 'd', 'e'].map((parkId) => ({
        ...mockParks[0],
        parkId,
        name: `Park ${parkId}`,
        image: `https://img.test/${parkId}.jpg`,
      }));
      const renderWhole = (trips: Partial<Apis['trips']> = {}) =>
        renderAt(
          '/trips/trip-1',
          tripsApis(
            { getTripRoute: jest.fn().mockResolvedValue(route), ...trips },
            { getParksByIds: jest.fn().mockResolvedValue(parksWithPhotos) },
          ),
        );

      test('lists a numbered photo card per park in route order, with the drive from the start, between days and home', async () => {
        renderWhole();

        const stops = within(
          await screen.findByRole('list', { name: 'Stops' }),
        );

        const cards = stops.getAllByRole('button');
        expect(stops.getAllByRole('listitem')).toHaveLength(5);
        expect(cards.map((card) => card.getAttribute('aria-label'))).toEqual([
          'Stop 1: Park a, Day 1, Thu, Dec 10',
          'Stop 2: Park b, Day 1, Thu, Dec 10',
          'Stop 3: Park c, Day 2, Fri, Dec 11',
          'Stop 4: Park d, Day 2, Fri, Dec 11',
          'Stop 5: Park e, Day 2, Fri, Dec 11',
        ]);
        await waitFor(() =>
          expect(
            cards.map((card) => card.querySelector('img')?.getAttribute('src')),
          ).toEqual(
            ['a', 'b', 'c', 'd', 'e'].map((id) => `https://img.test/${id}.jpg`),
          ),
        );
        expect(
          cards.map((card) => within(card).getByText(/^\d$/).textContent),
        ).toEqual(['1', '2', '3', '4', '5']);
        expect(stops.getAllByText(/ mi$/).map(stepText)).toEqual([
          '1 h · 40 mi',
          '1 h 30 min · 60 mi',
          'Drive home · 30 min · 20 mi',
        ]);
        expect(
          stops.getByText('Leave Denver, CO · Thu, Dec 10'),
        ).toBeInTheDocument();
        expect(
          stops.getByText('Back in Denver, CO · Fri, Dec 11'),
        ).toBeInTheDocument();
      });

      test('draws one drive line per park-to-park leg when the route carries them', async () => {
        const legs = [
          { driveMinutes: 20, distanceMiles: 10 },
          { driveMinutes: 40, distanceMiles: 30 },
          { driveMinutes: 30, distanceMiles: 20 },
          { driveMinutes: 30, distanceMiles: 20 },
          { driveMinutes: 30, distanceMiles: 20 },
          { driveMinutes: 30, distanceMiles: 20 },
        ];
        renderWhole({
          getTripRoute: jest.fn().mockResolvedValue({ ...route, legs }),
        });

        const stops = within(
          await screen.findByRole('list', { name: 'Stops' }),
        );

        expect((await stops.findAllByText(/ mi$/)).map(stepText)).toEqual([
          '20 min · 10 mi',
          '40 min · 30 mi',
          '30 min · 20 mi',
          '30 min · 20 mi',
          '30 min · 20 mi',
          'Drive home · 30 min · 20 mi',
        ]);
      });

      test('a park card opens its day', async () => {
        renderWhole();

        fireEvent.click(
          await screen.findByRole('button', {
            name: 'Stop 3: Park c, Day 2, Fri, Dec 11',
          }),
        );

        expect(await dayRegionName('Day 2')).toBeInTheDocument();
        expect(screen.queryByTestId('trip-map')).toBeNull();
      });

      test('when the route is unavailable the map area stays and says the map cannot load, beside the list', async () => {
        renderWhole({
          getTripRoute: jest.fn().mockRejectedValue(new Error('x')),
        });

        const stops = within(
          await screen.findByRole('list', { name: 'Stops' }),
        );

        expect(stops.getAllByRole('button')).toHaveLength(5);
        expect(stops.queryByText(/ mi$/)).toBeNull();
        expect(screen.queryByTestId('trip-map')).toBeNull();
        expect(
          await screen.findByText(/The map can't load right now/),
        ).toBeInTheDocument();
      });
    });

    test('Whole trip shows the totals, the route map and a card per park that opens its day', async () => {
      renderAt('/trips/trip-1?day=all', tripsApis());

      expect(await screen.findByTestId('trip-map')).toBeInTheDocument();
      expect(
        screen.getByRole('group', { name: 'Trip totals' }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Day 1' })).toBeNull();
      expect(
        screen.getByRole('button', { name: 'Whole trip' }),
      ).toHaveAttribute('aria-pressed', 'true');

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Stop 3: Park c, Day 2, Fri, Dec 11',
        }),
      );

      expect(await dayRegionName('Day 2')).toBeInTheDocument();
      expect(screen.queryByTestId('trip-map')).toBeNull();
    });

    test('a stop opens In the park and Camp here in a sheet, and Back closes it', async () => {
      renderAt(
        '/trips/trip-1?day=1',
        tripsApis(
          {},
          { getFacilities: jest.fn().mockResolvedValue(FACILITIES) },
        ),
      );
      const day = within(await dayRegionName('Day 1'));
      expect(day.queryByText('Camp here')).toBeNull();

      fireEvent.click(
        day.getAllByRole('button', { name: 'In the park and camping' })[0]!,
      );

      const sheet = within(
        await screen.findByRole('dialog', { name: 'Park a' }),
      );
      expect(await sheet.findByText('Camp here')).toBeInTheDocument();
      expect(sheet.getByText('Pine Flat')).toBeInTheDocument();
      expect(screen.getByTestId('location-search')).toHaveTextContent('park=a');

      fireEvent.click(screen.getByRole('button', { name: 'history back' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(screen.getByTestId('location-search')).not.toHaveTextContent(
        'park=',
      );
    });

    test('the header holds the one Share button, which opens the exports', async () => {
      renderAt('/trips/trip-1', tripsApis());

      const share = await screen.findAllByRole('button', { name: /^Share/ });

      expect(share.map((button) => button.textContent)).toEqual(['Share']);
      expect(
        screen.queryByRole('button', { name: 'Share trip link' }),
      ).toBeNull();
      expect(
        screen.getByRole('region', { name: 'Trip actions' }),
      ).not.toContainElement(share[0]!);
    });

    test('opening a trip, changing days and opening a sheet ask for the route once', async () => {
      const getTripRoute = jest.fn().mockResolvedValue(liveRoute);
      renderAt('/trips/trip-1?day=1', tripsApis({ getTripRoute }));

      await dayRegionName('Day 1');
      fireEvent.click(screen.getByRole('button', { name: 'Next day' }));
      fireEvent.click(screen.getByRole('button', { name: 'Whole trip' }));
      await screen.findByTestId('trip-map');
      fireEvent.click(
        screen.getByRole('button', {
          name: 'Stop 1: Park a, Day 1, Thu, Dec 10',
        }),
      );
      fireEvent.click(
        within(await dayRegionName('Day 1')).getAllByRole('button', {
          name: 'In the park and camping',
        })[0]!,
      );
      await screen.findByRole('dialog', { name: 'Park a' });

      expect(getTripRoute).toHaveBeenCalledTimes(1);
    });

    test('a trip with parks and no dates lists its parks and links to Edit to set Leave on', async () => {
      renderAt(
        '/trips/trip-1',
        tripsApis({
          getTrip: jest.fn().mockResolvedValue({
            ...savedTrip,
            tripDetails: [
              {
                parkDetails: [parkDetails('a'), parkDetails('b')],
                forecastDetails: [],
              },
            ],
            route: undefined,
          }),
        }),
      );

      expect(
        await screen.findByRole('heading', { name: 'Park a' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('heading', { name: 'Park b' }),
      ).toBeInTheDocument();
      expect(screen.getByText(/Edit it to set "Leave on"/)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute(
        'href',
        '/trips/trip-1/edit',
      );
      expect(screen.queryByRole('group', { name: 'Days' })).toBeNull();
    });

    test('Trips pins a trip in progress as Today, with a button that opens it', async () => {
      const summaries = [
        summary('later', inDays(10), inDays(12), 3),
        summary('now', inDays(-1), inDays(2), 5, { name: 'Utah loop' }),
      ];
      renderAt(
        '/trips',
        tripsApis({ listTrips: jest.fn().mockResolvedValue(summaries) }),
      );

      const today = within(
        await screen.findByRole('region', { name: 'Today' }),
      );

      expect(today.getByText('Utah loop')).toBeInTheDocument();
      expect(today.getByText('Day 2 of 4')).toBeInTheDocument();
      expect(today.getByRole('link', { name: 'Open today' })).toHaveAttribute(
        'href',
        '/trips/now?day=today',
      );
      expect(
        within(screen.getByRole('list'))
          .getAllByRole('link')
          .map((link) => link.getAttribute('href')),
      ).toEqual(['/trips/later']);
    });

    test('the Today card shows the photo of the first park the day visits, the last visited park on a drive-home day, and the first photo without day photos', async () => {
      const dayImages = [
        { date: inDays(-2), image: 'https://img.test/a.jpg' },
        { date: inDays(-1), image: 'https://img.test/b.jpg' },
        { date: inDays(1), image: 'https://img.test/c.jpg' },
      ];
      const parkImages = ['https://img.test/a.jpg', 'https://img.test/b.jpg'];
      renderAt(
        '/trips',
        tripsApis({
          listTrips: jest.fn().mockResolvedValue([
            summary('visiting', inDays(-2), inDays(1), 3, {
              parkImages,
              dayImages: [
                ...dayImages.slice(0, 2),
                { date: inDays(0), image: 'https://img.test/today.jpg' },
                dayImages[2]!,
              ],
            }),
            summary('drive-home', inDays(-2), inDays(0), 2, {
              parkImages,
              dayImages: dayImages.slice(0, 2),
            }),
            summary('older', inDays(-1), inDays(2), 2, { parkImages }),
          ]),
        }),
      );

      const [visiting, driveHome, older] = await screen.findAllByRole(
        'region',
        { name: 'Today' },
      );

      expect(visiting!.querySelector('img')).toHaveAttribute(
        'src',
        'https://img.test/today.jpg',
      );
      expect(driveHome!.querySelector('img')).toHaveAttribute(
        'src',
        'https://img.test/b.jpg',
      );
      expect(older!.querySelector('img')).toHaveAttribute(
        'src',
        'https://img.test/a.jpg',
      );
    });

    test('the Today card photo is sharp on a wide screen, and a trip with no photos keeps the plain card', async () => {
      const nps = 'https://www.nps.gov/common/uploads/a.jpg';
      renderAt(
        '/trips',
        tripsApis({
          listTrips: jest
            .fn()
            .mockResolvedValue([
              summary('photo', inDays(-1), inDays(2), 2, { parkImages: [nps] }),
              summary('bare', inDays(-1), inDays(2), 2),
            ]),
        }),
      );

      const [photo, bare] = await screen.findAllByRole('region', {
        name: 'Today',
      });

      expect(photo!.querySelector('img')).toHaveAttribute(
        'srcset',
        `${nps}?width=1000 1000w, ${nps}?width=1600 1600w, ${nps}?width=2400 2400w`,
      );
      expect(bare!.querySelector('img')).toBeNull();
      expect(bare).not.toHaveClass('todayPhoto');
    });

    test('Trips counts the drive-home day in the Today card', async () => {
      renderAt(
        '/trips',
        tripsApis({
          listTrips: jest
            .fn()
            .mockResolvedValue([summary('now', inDays(0), inDays(2), 2)]),
        }),
      );

      const today = within(
        await screen.findByRole('region', { name: 'Today' }),
      );

      expect(today.getByText('Day 1 of 3')).toBeInTheDocument();
    });

    test('Trips pins nothing when no trip is in progress', async () => {
      renderAt(
        '/trips',
        tripsApis({
          listTrips: jest
            .fn()
            .mockResolvedValue([summary('later', inDays(10), inDays(12), 3)]),
        }),
      );

      await screen.findByRole('list');

      expect(screen.queryByRole('region', { name: 'Today' })).toBeNull();
    });
  });
});
