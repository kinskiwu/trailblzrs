import {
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
import { MemoryRouter, useLocation } from 'react-router';
import App from '../src/App';
import { ApiProvider, type Apis } from '../src/api/ApiProvider';
import { TripDraftProvider } from '../src/contexts/TripDraftContext';
import { freezeClockAt } from './support/freezeClockAt';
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
import type { TripBody } from '../src/api/TripsApi';
import { tripKeys } from '../src/queries/trips';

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
      updateTrip: jest.fn().mockResolvedValue('trip-1'),
      getTripRoute: jest.fn().mockResolvedValue(liveRoute),
      ...trips,
    },
  });

const LocationStateProbe = () => (
  <pre data-testid='location-state'>{JSON.stringify(useLocation().state)}</pre>
);

const renderAt = (
  path: string,
  apis: Apis,
  queryClient: QueryClient = newQueryClient(),
  initialSelections: ParkSelection[] = [],
) =>
  render(
    <QueryClientProvider client={queryClient}>
      <ApiProvider apis={apis}>
        <TripDraftProvider
          initialSelections={initialSelections}
          initialVisitDate={new Date().toLocaleDateString('en-CA')}
        >
          <MemoryRouter initialEntries={[path]}>
            <App />
            <LocationStateProbe />
          </MemoryRouter>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );

const TRIP_TITLE = 'Dec 10 – 11';

// Editing starts with no visit date, and the field accepts only the next 7 days.
const TODAY = '2026-12-13';
const freezeClockAtToday = () => freezeClockAt(new Date(2026, 11, 13, 12));
const setVisitDate = (label: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value: TODAY } });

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

const openEditSheet = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
  return within(await screen.findByRole('dialog', { name: 'Edit trip' }));
};

const startEditing = async () => {
  const sheet = await openEditSheet();
  fireEvent.click(sheet.getByRole('button', { name: 'Parks and dates' }));
  await screen.findByText('5 parks picked');
};

const namedTrip: Trip = { ...savedTrip, name: 'Desert loop' };

const deleteFromEditSheet = async () => {
  const sheet = await openEditSheet();
  fireEvent.click(sheet.getByRole('button', { name: 'Delete trip' }));
  await screen.findByRole('heading', { name: 'My trips' });
};

const goneFailure = (status: number, data?: unknown) =>
  axiosFailure(`Request failed with status code ${status}`, { status, data });

const stubCacheStorage = () => {
  const cache = { delete: jest.fn().mockResolvedValue(true) };
  const cacheStorage = { open: jest.fn().mockResolvedValue(cache) };
  Object.defineProperty(globalThis, 'caches', {
    value: cacheStorage,
    configurable: true,
  });
  return { cache, cacheStorage };
};

const openShareSheet = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Share trip' }));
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

  test('edit trip: Edit loads selections, Save calls PUT with the stored form of the live route and returns to the itinerary', async () => {
    const getTripRoute = jest
      .fn()
      .mockResolvedValue({ ...liveRoute, maxDriveHours: 7 });
    const apis = tripsApis({ getTripRoute });
    renderAt('/trips/trip-1', apis);
    await screen.findByRole('group', { name: 'Trip totals' });

    await startEditing();
    fireEvent.click(screen.getByText('Save changes'));

    expect(await findItineraryTitle()).toHaveFocus();
    expect(document.title).toBe(`${TRIP_TITLE} · Trailblzrs`);
    expect(apis.trips.updateTrip).toHaveBeenCalledWith(
      'trip-1',
      {
        parkSelections,
        route: { ...storedRoute, maxDriveHours: 7 },
        vehicle,
      },
      0,
    );
    expect(apis.trips.createTrip).not.toHaveBeenCalled();
  });

  test('edit trip: with the live route unavailable, Save sends the stored route unchanged', async () => {
    const getTripRoute = jest
      .fn()
      .mockRejectedValue(axiosFailure('Unavailable', { status: 503 }));
    const apis = tripsApis({
      getTripRoute,
      getTrip: jest.fn().mockResolvedValue({ ...savedTrip, revision: 7 }),
    });
    renderAt('/trips/trip-1', apis);
    await screen.findByText('Map and drive times need a connection');

    await startEditing();
    fireEvent.click(screen.getByText('Save changes'));

    expect(await findItineraryTitle()).toBeInTheDocument();
    expect(apis.trips.updateTrip).toHaveBeenCalledWith(
      'trip-1',
      { parkSelections, route: storedRoute, vehicle },
      7,
    );
  });

  test('edit trip: a trip saved before the migration is saved without a route', async () => {
    const apis = tripsApis({
      getTrip: jest.fn().mockResolvedValue(legacyTrip),
    });
    renderAt('/trips/trip-1', apis);

    await startEditing();
    fireEvent.click(screen.getByText('Save changes'));

    await findItineraryTitle();
    const [, body] = (apis.trips.updateTrip as jest.Mock).mock.calls[0];
    expect(body).not.toHaveProperty('route');
    expect(body.parkSelections).toEqual(parkSelections);
  });

  test('a hand-entered car saves with the trip and comes back in hand-entry mode on edit', async () => {
    freezeClockAtToday();
    let stored: Trip = { ...savedTrip, vehicle: undefined };
    const apis = tripsApis(
      {
        getTrip: jest.fn(() => Promise.resolve(stored)),
        updateTrip: jest.fn((_tripId: string, body: TripBody) => {
          stored = { ...stored, vehicle: body.vehicle };
          return Promise.resolve('trip-1');
        }),
      },
      {},
      {
        plan: {
          plan: jest.fn().mockResolvedValue({
            route: liveRoute,
            parkSelections,
            daysNeeded: 2,
          }),
        },
        vehicles: {
          getVehicle: jest.fn().mockRejectedValue(new Error('down')),
          getFuelPrices: jest.fn().mockResolvedValue({
            regular: 3.64,
            midgrade: 4.2,
            premium: 4.8,
            diesel: 4.1,
          }),
        },
      },
    );
    const openPlanner = async () => {
      await startEditing();
      fireEvent.click(screen.getByRole('button', { name: 'Plan trip' }));
      return screen.findByLabelText('City and highway miles per gallon');
    };
    renderAt('/trips/trip-1', apis);
    await screen.findByRole('group', { name: 'Trip totals' });

    fireEvent.change(await openPlanner(), { target: { value: '31' } });
    fireEvent.click(screen.getByRole('button', { name: 'Fewer travelers' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fewer travelers' }));
    setVisitDate('Leave on');
    fireEvent.click(screen.getByRole('button', { name: 'Plan my route' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Use this plan' }),
    );
    fireEvent.click(await screen.findByText('Save changes'));

    const handEnteredCar = {
      label: 'Your car',
      mpg: 31,
      passengers: 5,
      pricePerGallon: 3.64,
    };
    await findItineraryTitle();
    expect(apis.trips.updateTrip).toHaveBeenCalledWith(
      'trip-1',
      expect.objectContaining({ vehicle: handEnteredCar }),
      0,
    );
    const stats = await screen.findByRole('group', { name: 'Trip totals' });
    expect(await within(stats).findByText('$12')).toBeInTheDocument();

    expect(await openPlanner()).toHaveValue(31);
    expect(screen.getByLabelText('Gas price per gallon')).toHaveValue(3.64);
    expect(screen.getByLabelText('Travelers')).toHaveTextContent('5');
    expect(
      screen.queryByRole('button', { name: 'Change' }),
    ).not.toBeInTheDocument();
  });

  test('editing a trip with a hand-entered car can switch to a looked-up car', async () => {
    const handEnteredCar = {
      label: 'Your car',
      mpg: 31,
      passengers: 5,
      pricePerGallon: 3.64,
    };
    const apis = tripsApis(
      {
        getTrip: jest
          .fn()
          .mockResolvedValue({ ...savedTrip, vehicle: handEnteredCar }),
      },
      {},
      {
        vehicles: {
          getVehicle: jest.fn().mockResolvedValue({
            ...vehicle,
            cityMpg: 36,
            highwayMpg: 36,
            vehicleClass: 'Minivan - 2WD',
            bodyType: 'minivan',
          }),
          getFuelPrices: jest.fn().mockResolvedValue({
            regular: 3.64,
            midgrade: 4.2,
            premium: 4.8,
            diesel: 4.1,
          }),
        },
      },
    );
    renderAt('/trips/trip-1', apis);
    await startEditing();
    fireEvent.click(screen.getByRole('button', { name: 'Plan trip' }));

    fireEvent.click(
      await screen.findByRole('button', { name: 'Look up your car' }),
    );

    expect(await screen.findByText(vehicle.label)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Change' })).toBeInTheDocument();
    expect(screen.getByLabelText('Travelers')).toHaveTextContent('5');
  });

  test('save failure keeps the selections and shows an error with Try again', async () => {
    const updateTrip = jest
      .fn()
      .mockRejectedValueOnce(new Error('Request failed with status code 500'))
      .mockResolvedValue('trip-1');
    renderAt('/trips/trip-1', tripsApis({ updateTrip }));

    await startEditing();
    fireEvent.click(screen.getByText('Save changes'));

    expect(
      await screen.findByText("Couldn't save your trip. Try again."),
    ).toBeInTheDocument();
    expect(screen.getByText('5 parks picked')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Try again'));

    expect(await findItineraryTitle()).toBeInTheDocument();
    expect(updateTrip).toHaveBeenCalledTimes(2);
  });

  test('changing the parks of a routed trip saves the stored route fitted to them, keeps the totals, and says the changes were saved', async () => {
    freezeClockAtToday();
    let saved = savedTrip;
    const apis = tripsApis({
      getTrip: jest.fn(async () => saved),
      updateTrip: jest.fn(async (_tripId: string, body: TripBody) => {
        saved = { ...savedTrip, route: body.route };
        return 'trip-1';
      }),
    });
    renderAt('/trips/trip-1', apis);
    await screen.findByRole('group', { name: 'Trip totals' });

    await startEditing();
    fireEvent.click(
      (await screen.findAllByRole('button', { name: /^Add .* to trip$/ }))[0],
    );
    setVisitDate('Visit date');
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    fireEvent.click(screen.getByText('Save changes'));

    await waitFor(() =>
      expect(
        screen.getByText('Changes saved').closest('[role="status"]'),
      ).toBeInTheDocument(),
    );
    const [, body] = (apis.trips.updateTrip as jest.Mock).mock.calls[0];
    expect(body.parkSelections).toHaveLength(6);
    expect(body.route).toEqual({
      ...storedRoute,
      days: [
        ...storedRoute.days,
        { date: TODAY, parkIds: [mockParks[0].parkId] },
      ],
    });
    expect(body.vehicle).toEqual(vehicle);
    expect(
      await screen.findByRole('group', { name: 'Trip totals' }),
    ).toBeInTheDocument();
    expect(apis.trips.getTrip).toHaveBeenCalledTimes(2);
  });

  test('Create trip lands on the trip, which says it was saved and clears the notice from history', async () => {
    const createTrip = jest.fn().mockResolvedValue('trip-1');
    renderAt('/parks', tripsApis({ createTrip }));

    fireEvent.click(
      (await screen.findAllByRole('button', { name: /^Add .* to trip$/ }))[0],
    );
    fireEvent.click(screen.getByRole('button', { name: 'Create trip' }));

    await waitFor(() =>
      expect(
        screen.getByText('Trip saved').closest('[role="status"]'),
      ).toBeInTheDocument(),
    );
    expect(await findItineraryTitle()).toHaveFocus();
    expect(screen.getByTestId('location-state')).toHaveTextContent('null');
  });

  test('editing over unsaved picks asks first: Cancel keeps them, Replace starts the edit', async () => {
    const apis = tripsApis({
      getTrip: jest.fn().mockResolvedValue(namedTrip),
      listTrips: jest
        .fn()
        .mockResolvedValue([
          summary('trip-1', inDays(1), inDays(2), 5, { name: 'Desert loop' }),
        ]),
    });
    renderAt(
      '/trips/trip-1',
      apis,
      newQueryClient(),
      parkSelections.slice(0, 3),
    );

    let sheet = await openEditSheet();
    fireEvent.click(sheet.getByRole('button', { name: 'Parks and dates' }));
    const prompt = within(
      await screen.findByRole('dialog', { name: 'Replace your 3 picks?' }),
    );
    expect(prompt.getByText(/Desert loop/)).toBeInTheDocument();
    fireEvent.click(prompt.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Desert loop' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Explore' }));
    expect(await screen.findByText('3 parks picked')).toBeInTheDocument();
    expect(screen.queryByText('Save changes')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Trips' }));
    fireEvent.click(await screen.findByRole('link', { name: /Desert loop/ }));
    sheet = await openEditSheet();
    fireEvent.click(sheet.getByRole('button', { name: 'Parks and dates' }));
    fireEvent.click(
      within(
        await screen.findByRole('dialog', { name: 'Replace your 3 picks?' }),
      ).getByRole('button', { name: 'Replace' }),
    );

    expect(await screen.findByText('5 parks picked')).toBeInTheDocument();
    expect(screen.getByText('Save changes')).toBeInTheDocument();
  });

  test('removing every park in edit mode offers to delete the trip, which lands on My trips with the Undo bar', async () => {
    const deleteTrip = jest.fn().mockResolvedValue(undefined);
    const apis = tripsApis({
      getTrip: jest.fn().mockResolvedValue(namedTrip),
      listTrips: jest.fn().mockResolvedValue([]),
      deleteTrip,
    });
    renderAt('/trips/trip-1', apis);
    await startEditing();
    expect(screen.queryByText(/No parks left/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '5 parks picked' }));
    for (let left = 5; left > 0; left -= 1)
      fireEvent.click(screen.getAllByRole('button', { name: /^Remove / })[0]);

    expect(
      await screen.findByText(
        'No parks left in this trip. Delete it, or add a park.',
      ),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete trip' }));

    await screen.findByRole('heading', { name: 'My trips' });
    expect(deleteTrip).toHaveBeenCalledWith('trip-1');
    expect(await screen.findByText(/Deleted "Desert loop"\./)).toBeVisible();
  });

  test('Cancel editing returns the Parks page to creating a new trip', async () => {
    const apis = tripsApis();
    renderAt('/trips/trip-1', apis);

    await startEditing();
    fireEvent.click(screen.getByText('Cancel editing'));

    expect(screen.queryByText(/parks? picked/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Create trip' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Save changes')).not.toBeInTheDocument();
  });

  test('Cancel editing clears a save error', async () => {
    const updateTrip = jest.fn().mockRejectedValue(new Error('500'));
    renderAt('/trips/trip-1', tripsApis({ updateTrip }));

    await startEditing();
    fireEvent.click(screen.getByText('Save changes'));
    await screen.findByText("Couldn't save your trip. Try again.");
    fireEvent.click(screen.getByText('Cancel editing'));

    expect(
      screen.queryByText("Couldn't save your trip. Try again."),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Try again')).not.toBeInTheDocument();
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
      '(min-width: 1024px) calc((min(100vw, 1200px) - 64px) / 3), calc(100vw - 40px)',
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
      heading.parentElement?.querySelector('[aria-hidden="true"] img'),
    ).not.toBeNull();
  });

  test('a park with null forecast shows "No forecast yet. Forecasts reach about 7 days ahead."', async () => {
    renderAt('/trips/trip-1', tripsApis());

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
      '/trips/trip-1',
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
    await screen.findByRole('button', { name: 'Share trip' });
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  });

  test('edit trip: a named trip keeps its name when saved', async () => {
    const apis = tripsApis({
      getTrip: jest.fn().mockResolvedValue({ ...savedTrip, name: 'Utah loop' }),
    });
    renderAt('/trips/trip-1', apis);
    await screen.findByRole('group', { name: 'Trip totals' });

    await startEditing();
    fireEvent.click(screen.getByText('Save changes'));

    await screen.findByRole('heading', { name: 'Utah loop' });
    expect(apis.trips.updateTrip).toHaveBeenCalledWith(
      'trip-1',
      expect.objectContaining({ name: 'Utah loop' }),
      0,
    );
  });

  test('the itinerary dock holds Edit and Share trip, and the exports sit in the Share sheet', async () => {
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
    expect(
      within(dock)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Edit', 'Share trip']);
    expect(within(dock).queryByRole('link')).not.toBeInTheDocument();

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
        screen.getByRole('link', { name: 'New trip' }),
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

  describe('deleting and restoring a trip', () => {
    afterEach(() => {
      Object.defineProperty(globalThis, 'caches', {
        value: undefined,
        configurable: true,
      });
    });

    test('Delete trip lands on My trips with an Undo bar, drops the offline copy and the edit draft, and Undo restores the trip', async () => {
      const { cache } = stubCacheStorage();
      const deleteTrip = jest.fn().mockResolvedValue(undefined);
      const restoreTrip = jest.fn().mockResolvedValue(undefined);
      const apis = tripsApis({
        getTrip: jest.fn().mockResolvedValue(namedTrip),
        listTrips: jest.fn().mockResolvedValue([
          summary('trip-1', inDays(1), inDays(2), 5, {
            name: 'Desert loop',
          }),
        ]),
        deleteTrip,
        restoreTrip,
      });
      const queryClient = newQueryClient();
      const removeQueries = jest.spyOn(queryClient, 'removeQueries');
      renderAt('/trips/trip-1', apis, queryClient);
      await startEditing();
      fireEvent.click(screen.getByRole('link', { name: 'Trips' }));
      fireEvent.click(await screen.findByRole('link', { name: /Desert loop/ }));

      await deleteFromEditSheet();

      expect(deleteTrip).toHaveBeenCalledWith('trip-1');
      await waitFor(() =>
        expect(cache.delete).toHaveBeenCalledWith('/api/trips/trip-1'),
      );
      const bar = await screen.findByText(/Deleted "Desert loop"\./);
      expect(removeQueries).toHaveBeenCalledWith({
        queryKey: tripKeys.detail('trip-1'),
      });
      expect(bar.closest('[role="status"]')).not.toBeNull();
      fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

      await waitFor(() => expect(restoreTrip).toHaveBeenCalledWith('trip-1'));
      await waitFor(() =>
        expect(screen.queryByText(/Deleted "Desert loop"/)).toBeNull(),
      );
      fireEvent.click(screen.getByRole('link', { name: 'Explore' }));
      await screen.findByRole('searchbox');
      expect(screen.queryByText('5 parks picked')).not.toBeInTheDocument();
    });

    const failedUndo = () =>
      tripsApis({
        getTrip: jest.fn().mockResolvedValue(namedTrip),
        deleteTrip: jest.fn().mockResolvedValue(undefined),
        restoreTrip: jest.fn().mockRejectedValue(goneFailure(500)),
      });
    const goneApis = (details: unknown) =>
      tripsApis({
        getTrip: jest
          .fn()
          .mockRejectedValueOnce(goneFailure(410, { details }))
          .mockResolvedValue(savedTrip),
        restoreTrip: jest.fn().mockResolvedValue(undefined),
      });

    const scenarios: Record<string, () => Promise<void>> = {
      'a failed Delete says so and keeps the sheet': async () => {
        renderAt(
          '/trips/trip-1',
          tripsApis({
            deleteTrip: jest.fn().mockRejectedValue(goneFailure(500)),
          }),
        );
        const sheet = await openEditSheet();
        fireEvent.click(sheet.getByRole('button', { name: 'Delete trip' }));

        expect(
          await screen.findByText("Couldn't delete. Try again."),
        ).toBeInTheDocument();
        expect(
          sheet.getByRole('button', { name: 'Delete trip' }),
        ).toBeEnabled();
      },
      'a failed Delete message clears when the sheet is closed and reopened':
        async () => {
          renderAt(
            '/trips/trip-1',
            tripsApis({
              deleteTrip: jest.fn().mockRejectedValue(goneFailure(500)),
            }),
          );
          const sheet = await openEditSheet();
          fireEvent.click(sheet.getByRole('button', { name: 'Delete trip' }));
          await screen.findByText("Couldn't delete. Try again.");
          fireEvent.click(sheet.getByRole('button', { name: 'Done' }));
          await openEditSheet();

          expect(
            screen.queryByText("Couldn't delete. Try again."),
          ).not.toBeInTheDocument();
        },
      'closing the sheet while Delete is pending still lands on My trips':
        async () => {
          let finishDelete = () => {};
          const deleteTrip = jest.fn(
            () => new Promise<void>((resolve) => (finishDelete = resolve)),
          );
          renderAt('/trips/trip-1', tripsApis({ deleteTrip }));
          const sheet = await openEditSheet();
          fireEvent.click(sheet.getByRole('button', { name: 'Delete trip' }));
          await waitFor(() => expect(deleteTrip).toHaveBeenCalled());
          fireEvent.keyDown(document, { key: 'Escape' });
          finishDelete();

          expect(
            await screen.findByRole('heading', { name: 'My trips' }),
          ).toBeInTheDocument();
          expect(await screen.findByText('Deleted trip.')).toBeInTheDocument();
        },
      'an unnamed trip says "Deleted trip."': async () => {
        renderAt(
          '/trips/trip-1',
          tripsApis({ deleteTrip: jest.fn().mockResolvedValue(undefined) }),
        );
        await deleteFromEditSheet();

        expect(await screen.findByText('Deleted trip.')).toBeInTheDocument();
      },
      'a failed Undo keeps the bar and says to try again': async () => {
        renderAt('/trips/trip-1', failedUndo());
        await deleteFromEditSheet();
        fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

        expect(
          await screen.findByText(/Couldn't restore\. Try again\./),
        ).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled();
      },
      'deleting another trip keeps the draft that edits this one': async () => {
        const getTrip = jest.fn((tripId: string) =>
          Promise.resolve({ ...namedTrip, tripId }),
        );
        renderAt(
          '/trips/trip-1',
          tripsApis({
            getTrip,
            listTrips: jest.fn().mockResolvedValue([
              summary('trip-2', inDays(1), inDays(2), 5, {
                name: 'Desert loop',
              }),
            ]),
            deleteTrip: jest.fn().mockResolvedValue(undefined),
          }),
        );
        await startEditing();
        fireEvent.click(screen.getByRole('link', { name: 'Trips' }));
        fireEvent.click(
          await screen.findByRole('link', { name: /Desert loop/ }),
        );
        await deleteFromEditSheet();
        fireEvent.click(screen.getByRole('link', { name: 'Explore' }));

        expect(await screen.findByText('5 parks picked')).toBeInTheDocument();
      },
      'the Undo bar stays when the trip list fails to load': async () => {
        renderAt(
          '/trips/trip-1',
          tripsApis({
            deleteTrip: jest.fn().mockResolvedValue(undefined),
            listTrips: jest.fn().mockRejectedValue(goneFailure(500)),
          }),
        );
        const sheet = await openEditSheet();
        fireEvent.click(sheet.getByRole('button', { name: 'Delete trip' }));

        expect(
          await screen.findByRole('button', { name: 'Undo' }),
        ).toBeInTheDocument();
      },
      'a 410 read offers the owner Restore, which shows the trip': async () => {
        const apis = goneApis('restorable');
        renderAt('/trips/trip-1', apis);
        await screen.findByText('This trip was deleted.');
        fireEvent.click(screen.getByRole('button', { name: 'Restore' }));

        expect(await findItineraryTitle()).toBeInTheDocument();
        expect(apis.trips.restoreTrip).toHaveBeenCalledWith('trip-1');
      },
      'a failed Restore says so on its own line under the notice': async () => {
        const apis = goneApis('restorable');
        apis.trips.restoreTrip = jest.fn().mockRejectedValue(goneFailure(500));
        renderAt('/trips/trip-1', apis);
        await screen.findByText('This trip was deleted.');
        fireEvent.click(screen.getByRole('button', { name: 'Restore' }));

        expect(
          await screen.findByText("Couldn't restore. Try again."),
        ).toBeInTheDocument();
        expect(
          screen.getByText('Restore it to get it back.'),
        ).toHaveTextContent(/^Restore it to get it back\.$/);
      },
      'a 410 read offers no Restore to anyone else': async () => {
        renderAt('/trips/trip-1', goneApis(null));
        await screen.findByText('This trip was deleted.');

        expect(
          screen.queryByRole('button', { name: 'Restore' }),
        ).not.toBeInTheDocument();
      },
      'Delete trip is disabled offline': async () => {
        renderAt('/trips/trip-1', tripsApis());
        onlineManager.setOnline(false);
        const sheet = await openEditSheet();

        expect(
          sheet.getByRole('button', { name: 'Delete trip' }),
        ).toBeDisabled();
      },
      'Restore is disabled offline': async () => {
        renderAt('/trips/trip-1', goneApis('restorable'));
        onlineManager.setOnline(false);
        await screen.findByText('This trip was deleted.');

        expect(screen.getByRole('button', { name: 'Restore' })).toBeDisabled();
      },
      'Undo is disabled offline': async () => {
        renderAt(
          '/trips/trip-1',
          tripsApis({ deleteTrip: jest.fn().mockResolvedValue(undefined) }),
        );
        await deleteFromEditSheet();
        await screen.findByRole('button', { name: 'Undo' });
        onlineManager.setOnline(false);

        expect(
          await screen.findByRole('button', { name: 'Undo' }),
        ).toBeDisabled();
      },
    };

    test.each(Object.keys(scenarios))('%s', (name) => scenarios[name]());

    test.each([
      [404, "We can't find this trip."],
      [410, 'This trip was deleted.'],
    ])(
      'a %i read evicts the offline copy and never shows the itinerary',
      async (status, notice) => {
        const { cache } = stubCacheStorage();
        const queryClient = newQueryClient();
        queryClient.setQueryData(tripKeys.detail('trip-1'), savedTrip, {
          updatedAt: 0,
        });
        const getTrip = jest.fn().mockRejectedValue(goneFailure(status));
        renderAt('/trips/trip-1', tripsApis({ getTrip }), queryClient);

        expect(await screen.findByText(notice)).toBeInTheDocument();
        await waitFor(() =>
          expect(cache.delete).toHaveBeenCalledWith('/api/trips/trip-1'),
        );
        expect(
          screen.queryByRole('heading', { name: TRIP_TITLE }),
        ).not.toBeInTheDocument();
        expect(
          screen.queryByRole('group', { name: 'Trip totals' }),
        ).not.toBeInTheDocument();
      },
    );
  });

  describe('renaming a trip', () => {
    const renamed = (revision: number) =>
      jest.fn().mockResolvedValue({ tripId: 'trip-1', revision });
    const nameField = (sheet: ReturnType<typeof within>) =>
      sheet.getByRole('textbox', { name: 'Name' });
    const saveName = (sheet: ReturnType<typeof within>, name: string) => {
      fireEvent.change(nameField(sheet), { target: { value: name } });
      fireEvent.click(sheet.getByRole('button', { name: 'Save name' }));
    };

    test('Save name renames the trip at its revision, and Undo renames it back at the new one', async () => {
      const renameTrip = renamed(1);
      const apis = tripsApis({
        getTrip: jest.fn().mockResolvedValue({ ...namedTrip, revision: 4 }),
        renameTrip,
      });
      renderAt('/trips/trip-1', apis);
      const sheet = await openEditSheet();
      expect(nameField(sheet)).toHaveValue('Desert loop');

      saveName(sheet, ' Fall trip ');

      await waitFor(() =>
        expect(renameTrip).toHaveBeenCalledWith('trip-1', 'Fall trip', 4),
      );
      expect(
        await screen.findByText('Renamed to "Fall trip".'),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('dialog', { name: 'Edit trip' }),
      ).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

      await waitFor(() =>
        expect(renameTrip).toHaveBeenLastCalledWith('trip-1', 'Desert loop', 1),
      );
      await waitFor(() =>
        expect(screen.queryByText(/Renamed to/)).not.toBeInTheDocument(),
      );
    });

    const scenarios: Record<string, () => Promise<void>> = {
      'a stale name keeps what was typed, refetches the trip and says it changed':
        async () => {
          const getTrip = jest.fn().mockResolvedValue(namedTrip);
          const renameTrip = jest.fn().mockRejectedValue(goneFailure(412));
          renderAt('/trips/trip-1', tripsApis({ getTrip, renameTrip }));
          const sheet = await openEditSheet();

          saveName(sheet, 'Fall trip');

          expect(
            await screen.findByText(
              'This trip changed on another device. Review the latest, then try again.',
            ),
          ).toBeInTheDocument();
          expect(nameField(sheet)).toHaveValue('Fall trip');
          await waitFor(() => expect(getTrip).toHaveBeenCalledTimes(2));
        },
      'another failure says the name was not saved and keeps the sheet':
        async () => {
          const renameTrip = jest.fn().mockRejectedValue(goneFailure(500));
          renderAt('/trips/trip-1', tripsApis({ renameTrip }));
          const sheet = await openEditSheet();

          saveName(sheet, 'Fall trip');

          expect(
            await screen.findByText("Couldn't save the name. Try again."),
          ).toBeInTheDocument();
          expect(nameField(sheet)).toHaveValue('Fall trip');
        },
      'a failed Undo says so and keeps the note': async () => {
        const renameTrip = jest
          .fn()
          .mockResolvedValueOnce({ tripId: 'trip-1', revision: 1 })
          .mockRejectedValue(goneFailure(500));
        renderAt('/trips/trip-1', tripsApis({ renameTrip }));
        saveName(await openEditSheet(), 'Fall trip');
        fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

        expect(
          await screen.findByText(/Couldn't undo\. Try again\./),
        ).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled();
      },
      'Undo after another device changed the trip says so and drops Undo':
        async () => {
          const renameTrip = jest
            .fn()
            .mockResolvedValueOnce({ tripId: 'trip-1', revision: 1 })
            .mockRejectedValue(goneFailure(412));
          renderAt('/trips/trip-1', tripsApis({ renameTrip }));
          saveName(await openEditSheet(), 'Fall trip');
          fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

          expect(
            await screen.findByText(/This trip changed on another device/),
          ).toBeInTheDocument();
          expect(
            screen.queryByRole('button', { name: 'Undo' }),
          ).not.toBeInTheDocument();
        },
      'a stale parks-and-dates save says so, then saves at the fresh revision':
        async () => {
          const updateTrip = jest
            .fn()
            .mockRejectedValueOnce(goneFailure(412))
            .mockResolvedValue('trip-1');
          const getTrip = jest
            .fn()
            .mockResolvedValueOnce(savedTrip)
            .mockResolvedValue({ ...savedTrip, revision: 3 });
          renderAt('/trips/trip-1', tripsApis({ getTrip, updateTrip }));
          await startEditing();

          fireEvent.click(screen.getByText('Save changes'));
          expect(
            await screen.findByText(
              'This trip changed on another device. Review the latest, then try again.',
            ),
          ).toBeInTheDocument();
          await waitFor(() => expect(getTrip).toHaveBeenCalledTimes(2));
          fireEvent.click(screen.getByText('Save changes'));

          await waitFor(() =>
            expect(updateTrip).toHaveBeenLastCalledWith(
              'trip-1',
              expect.anything(),
              3,
            ),
          );
        },
      'a stale save whose refetch fails shows the generic error and keeps the revision':
        async () => {
          const updateTrip = jest.fn().mockRejectedValue(goneFailure(412));
          const getTrip = jest
            .fn()
            .mockResolvedValueOnce(savedTrip)
            .mockRejectedValue(goneFailure(500));
          renderAt('/trips/trip-1', tripsApis({ getTrip, updateTrip }));
          await startEditing();

          fireEvent.click(screen.getByText('Save changes'));

          expect(
            await screen.findByText("Couldn't save your trip. Try again."),
          ).toBeInTheDocument();
          expect(
            screen.queryByText(
              'This trip changed on another device. Review the latest, then try again.',
            ),
          ).not.toBeInTheDocument();
          fireEvent.click(screen.getByText('Save changes'));
          await waitFor(() => expect(updateTrip).toHaveBeenCalledTimes(2));
          expect(updateTrip).toHaveBeenLastCalledWith(
            'trip-1',
            expect.anything(),
            0,
          );
        },
      'Save name is off until the name changes': async () => {
        renderAt('/trips/trip-1', tripsApis());
        const sheet = await openEditSheet();

        expect(sheet.getByRole('button', { name: 'Save name' })).toBeDisabled();
      },
      'Save name is disabled offline': async () => {
        renderAt('/trips/trip-1', tripsApis());
        onlineManager.setOnline(false);
        const sheet = await openEditSheet();
        fireEvent.change(nameField(sheet), { target: { value: 'Fall trip' } });

        expect(sheet.getByRole('button', { name: 'Save name' })).toBeDisabled();
      },
    };

    test.each(Object.keys(scenarios))('%s', (name) => scenarios[name]());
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

  const renderTrip = (trip: Trip, parks: Partial<Apis['parks']> = {}) =>
    renderAt(
      '/trips/trip-1',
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
    renderAt('/trips/trip-1', apis);

    expect(
      await screen.findByText(
        'Leave Denver, CO on Thu, Dec 10 · 2 h 30 min · 141 mi',
      ),
    ).toBeInTheDocument();
    expect(screen.getByTestId('trip-map')).toBeInTheDocument();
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
    renderAt('/trips/trip-1', tripsApis({ getTripRoute }));

    const lastDay = await screen.findByRole('region', { name: 'Day 2' });
    const steps = await within(lastDay).findAllByText(/ mi$/);

    expect(steps.map(stepText)).toEqual([
      '1 h · 40 mi',
      'Drive home · 30 min · 20 mi',
    ]);
    expect(lastDay.lastElementChild).toHaveTextContent('Drive home');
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
        'Day 2': ['1 h · 40 mi', 'Drive to Moab, UT · 30 min · 20 mi'],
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
        'Day 1': ['1 h · 40 mi'],
        'Day 2': ['Drive home · 30 min · 20 mi'],
      },
    },
  ])('$name', async ({ route, steps }) => {
    renderAt(
      '/trips/trip-1',
      tripsApis({ getTripRoute: jest.fn().mockResolvedValue(route) }),
    );

    for (const [day, expected] of Object.entries(steps)) {
      const region = await screen.findByRole('region', { name: day });
      const shown = await within(region).findAllByText(/ mi$/);
      expect(shown.map(stepText)).toEqual(expected);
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
      '/trips/trip-1',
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

  test('an NPS cover photo asks nps.gov for widths that fit the cover, starting at the trip card width', async () => {
    const photo = 'https://www.nps.gov/common/uploads/a.jpg';
    const parks = [
      { ...mockParks[0], parkId: 'a', name: 'Park a', image: photo },
    ];
    renderAt(
      '/trips/trip-1',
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
      '/trips/trip-1',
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
    renderTrip(savedTrip);

    const stats = await screen.findByRole('group', { name: 'Trip totals' });

    expect(within(stats).getByText('100')).toBeInTheDocument();
    expect(within(stats).getByText('miles')).toBeInTheDocument();
    expect(within(stats).getByText('2 h 30 min')).toBeInTheDocument();
    expect(within(stats).getByText('$10')).toBeInTheDocument();
    expect(within(stats).getByText('fuel')).toBeInTheDocument();
  });

  test('online with the route service down: the parks list, the connection note, no totals and no map', async () => {
    const getTripRoute = jest
      .fn()
      .mockRejectedValue(axiosFailure('Service Unavailable', { status: 503 }));
    renderAt('/trips/trip-1', tripsApis({ getTripRoute }));

    expect(
      await screen.findByText('Map and drive times need a connection'),
    ).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Park a' })).toBeInTheDocument();
    expect(
      screen.queryByRole('group', { name: 'Trip totals' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByTestId('trip-map')).not.toBeInTheDocument();
  });

  test('offline: the live route is not requested, and the outline shows stop dots, no route line and the note', async () => {
    onlineManager.setOnline(false);
    const apis = tripsApis(
      {},
      {
        getParksByIds: jest
          .fn()
          .mockResolvedValue([
            parkWithCoordinates('a'),
            parkWithCoordinates('b'),
          ]),
      },
    );
    renderAt('/trips/trip-1', apis);

    expect(
      await screen.findByText('Map and drive times need a connection'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(document.querySelectorAll('svg circle').length).toBeGreaterThan(0),
    );
    expect(document.querySelector('polyline')).toBeNull();
    expect(apis.trips.getTripRoute).not.toHaveBeenCalled();
  });

  test('a trip saved before the migration lists its parks with no map section and asks for no live route', async () => {
    const apis = tripsApis({
      getTrip: jest.fn().mockResolvedValue(legacyTrip),
    });
    renderAt('/trips/trip-1', apis);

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

  test('each day has a pill that toggles on and off', async () => {
    renderTrip(savedTrip);

    const thursday = await screen.findByRole('button', { name: 'Thu 10' });
    expect(screen.getByRole('button', { name: 'Fri 11' })).toBeInTheDocument();
    expect(thursday).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(thursday);
    expect(thursday).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(thursday);
    expect(thursday).toHaveAttribute('aria-pressed', 'false');
  });

  test('the cover share button shares the trip link, and a day pill scrolls to its day', async () => {
    const share = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', {
      value: share,
      configurable: true,
    });
    try {
      renderTrip(savedTrip);

      fireEvent.click(
        await screen.findByRole('button', { name: 'Share trip link' }),
      );
      await waitFor(() =>
        expect(share).toHaveBeenCalledWith({
          title: 'Dec 10 – 11 · Trailblzrs',
          url: `${window.location.origin}/trips/trip-1`,
        }),
      );

      fireEvent.click(screen.getByRole('button', { name: 'Fri 11' }));
      expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
      expect(screen.getByRole('region', { name: 'Day 2' }).id).toBe(
        'day-2026-12-11',
      );
    } finally {
      Reflect.deleteProperty(navigator, 'share');
    }
  });

  test('client code never touches localStorage', async () => {
    const spy = jest.spyOn(Storage.prototype, 'setItem');
    renderAt('/trips/trip-1', tripsApis());

    await startEditing();
    fireEvent.click(screen.getByText('Save changes'));
    await findItineraryTitle();

    expect(spy).not.toHaveBeenCalled();
  });
});
