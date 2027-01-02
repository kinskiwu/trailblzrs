import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router';
import App from '../src/App';
import { ApiProvider, type Apis } from '../src/api/ApiProvider';
import {
  TripDraftProvider,
  useTripDraft,
} from '../src/contexts/TripDraftContext';
import { SETTLE_MS } from '../src/hooks/useTripEditor';
import { STALE_TRIP_MESSAGE } from '../src/lib/staleTrip';
import type {
  Place,
  PlanResult,
  StoredRoute,
  Trip,
  TripRoute,
  VehicleSettings,
  VehicleSpec,
} from '../src/types';
import { dragWithKeyboard, stackRowRects } from './support/reorderParks';
import { newQueryClient, stubApis } from './support/stubApis';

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

const SETTLED = { timeout: SETTLE_MS * 4 };

const today = () => new Date().toLocaleDateString('en-CA');

const DENVER: Place = {
  placeId: 'denver-id',
  label: 'Denver, CO',
  lat: 39.74,
  lon: -104.99,
};

const SIENNA: VehicleSettings = {
  vehicleId: 48904,
  label: '2025 Toyota Sienna 2WD',
  mpg: 36,
  fuelType: 'Regular Gasoline',
  passengers: 7,
  pricePerGallon: 3.64,
};

const SIENNA_SPEC: VehicleSpec = {
  vehicleId: SIENNA.vehicleId!,
  label: SIENNA.label,
  mpg: SIENNA.mpg,
  cityMpg: 36,
  highwayMpg: 36,
  fuelType: SIENNA.fuelType!,
  vehicleClass: 'Minivan - 2WD',
  bodyType: 'minivan',
};

const NULL_FORECAST = {
  high: null,
  low: null,
  weather: null,
  windSpeed: null,
  humidity: null,
  precipitationChance: null,
  icon: null,
};

const parkNamed = (parkId: string, name: string) => ({
  parkId,
  name,
  activities: [],
  topics: [],
});
const PARKS = [
  parkNamed('yose', 'Yosemite'),
  parkNamed('zion', 'Zion'),
  parkNamed('bryce', 'Bryce Canyon'),
];

const tripOf = (parkIds: string[], extras: Partial<Trip> = {}): Trip => ({
  tripId: 'trip-1',
  tripDetails: parkIds.length
    ? [
        {
          ...(extras.route ? { date: today() } : {}),
          parkDetails: parkIds.map((parkId) => ({
            parkId,
            parkName: parkId,
            state: 'CA',
            npsLink: '',
            directions: '',
          })),
          forecastDetails: parkIds.map((parkId) => ({
            parkId,
            ...NULL_FORECAST,
          })),
        },
      ]
    : [],
  isOwner: true,
  ownerName: 'Ana Wu',
  revision: 0,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-02T00:00:00.000Z',
  ...extras,
});

const STORED_ROUTE: StoredRoute = {
  startPlaceId: DENVER.placeId,
  endPlaceId: DENVER.placeId,
  roundTrip: true,
  maxDriveHours: 6,
  days: [{ date: today(), parkIds: ['yose', 'zion'] }],
};

const liveRouteOf = (parkIds: string[], maxDriveHours = 6): TripRoute => ({
  start: DENVER,
  end: DENVER,
  roundTrip: true,
  maxDriveHours,
  geometry: [],
  days: [
    {
      date: today(),
      parkIds,
      driveMinutes: 120,
      distanceMiles: 100,
      longDrive: false,
    },
  ],
});

const planResultOf = (parkIds: string[], maxDriveHours = 6): PlanResult => ({
  route: liveRouteOf(parkIds, maxDriveHours),
  parkSelections: parkIds.map((parkId) => ({ parkId, visitDate: today() })),
  daysNeeded: 1,
});

const routedTrip = () =>
  tripOf(['yose', 'zion'], { route: STORED_ROUTE, vehicle: SIENNA });

const failure = (status: number) =>
  Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    response: { status },
  });

const editApis = ({
  trips = {},
  plan = {},
  vehicles = {},
}: {
  trips?: Partial<Apis['trips']>;
  plan?: Partial<Apis['plan']>;
  vehicles?: Partial<Apis['vehicles']>;
} = {}) => {
  let revision = 0;
  return stubApis({
    parks: { getParksByIds: jest.fn().mockResolvedValue(PARKS) },
    plan: {
      plan: jest.fn(({ parkIds, maxDriveHours }) =>
        Promise.resolve(planResultOf(parkIds, maxDriveHours)),
      ),
      resolvePlace: jest.fn().mockResolvedValue(DENVER),
      reversePlace: jest.fn().mockResolvedValue(DENVER),
      ...plan,
    },
    trips: {
      getTrip: jest.fn().mockResolvedValue(routedTrip()),
      getTripRoute: jest.fn().mockResolvedValue(liveRouteOf(['yose', 'zion'])),
      updateTrip: jest.fn(() =>
        Promise.resolve({ tripId: 'trip-1', revision: ++revision }),
      ),
      ...trips,
    },
    vehicles,
  });
};

const LocationProbe = () => {
  const { pathname } = useLocation();
  const { pickedParkIds } = useTripDraft();
  return (
    <>
      <output data-testid='path'>{pathname}</output>
      <output data-testid='picks'>{pickedParkIds.join(',')}</output>
    </>
  );
};

const renderEditor = (
  apis: Apis,
  entry: string | object = '/trips/trip-1/edit',
  initialPicks: string[] = [],
) =>
  render(
    <QueryClientProvider client={newQueryClient()}>
      <ApiProvider apis={apis}>
        <TripDraftProvider initialPicks={initialPicks}>
          <MemoryRouter initialEntries={[entry]}>
            <App />
            <LocationProbe />
          </MemoryRouter>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );

const waitUntilReady = async () => {
  await screen.findByRole('heading', { name: 'Your trip' });
  await waitFor(() => expect(doneButton()).toBeEnabled());
};

const doneButton = () => screen.getByRole('button', { name: 'Done' });

const setDriveHours = (hours: number) =>
  fireEvent.change(screen.getByLabelText('Max driving per day'), {
    target: { value: String(hours) },
  });

const openCarPanel = () =>
  fireEvent.click(
    screen.getByRole('button', { name: /Car and gas|mpg|Change/ }),
  );

const setGasPrice = (price: string) => {
  openCarPanel();
  fireEvent.change(screen.getByLabelText('Gas price per gallon'), {
    target: { value: price },
  });
};

const stubGeolocation = () =>
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: (onSuccess: (position: unknown) => void) =>
        onSuccess({ coords: { latitude: DENVER.lat, longitude: DENVER.lon } }),
    },
  });

const stubCacheStorage = () => {
  const cache = { delete: jest.fn().mockResolvedValue(true) };
  Object.defineProperty(globalThis, 'caches', {
    value: { open: jest.fn().mockResolvedValue(cache) },
    configurable: true,
  });
  return cache;
};

describe('Edit trip page', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    stackRowRects();
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'caches', {
      value: undefined,
      configurable: true,
    });
  });

  test('a new trip lists its parks, gets a route once the start is set, and saves it', async () => {
    const apis = editApis({
      trips: {
        getTrip: jest.fn().mockResolvedValue(tripOf(['yose', 'zion'])),
        getTripRoute: jest.fn(),
      },
    });
    renderEditor(apis);
    await waitUntilReady();
    expect(await screen.findByText('Yosemite')).toBeInTheDocument();
    expect(screen.getByText('2 parks')).toBeInTheDocument();
    expect(apis.plan.plan).not.toHaveBeenCalled();

    stubGeolocation();
    fireEvent.click(
      screen.getByRole('button', { name: 'Use my current location' }),
    );

    await waitFor(
      () => expect(apis.trips.updateTrip).toHaveBeenCalledTimes(1),
      SETTLED,
    );
    expect(apis.plan.plan).toHaveBeenCalledTimes(1);
    expect(apis.plan.plan).toHaveBeenCalledWith(
      expect.objectContaining({
        start: DENVER,
        parkIds: ['yose', 'zion'],
        startDate: today(),
        keepOrder: false,
      }),
    );
    expect(apis.trips.updateTrip).toHaveBeenCalledWith(
      'trip-1',
      expect.objectContaining({
        parkSelections: [
          { parkId: 'yose', visitDate: today() },
          { parkId: 'zion', visitDate: today() },
        ],
        route: expect.objectContaining({ startPlaceId: 'denver-id' }),
      }),
      0,
    );
    await waitFor(() =>
      expect(
        screen.getAllByRole('status').map((line) => line.textContent),
      ).toContain('Saved'),
    );
  });

  test('several route changes in a row make one Routes call, and a car or gas change makes none', async () => {
    const apis = editApis();
    renderEditor(apis);
    await waitUntilReady();

    setDriveHours(7);
    setDriveHours(8);
    await dragWithKeyboard('Zion', 'ArrowUp');

    await waitFor(
      () => expect(apis.trips.updateTrip).toHaveBeenCalledTimes(1),
      SETTLED,
    );
    expect(apis.plan.plan).toHaveBeenCalledTimes(1);
    expect(apis.plan.plan).toHaveBeenCalledWith(
      expect.objectContaining({
        parkIds: ['zion', 'yose'],
        maxDriveHours: 8,
        keepOrder: true,
      }),
    );

    setGasPrice('4.25');

    await waitFor(
      () => expect(apis.trips.updateTrip).toHaveBeenCalledTimes(2),
      SETTLED,
    );
    expect(apis.plan.plan).toHaveBeenCalledTimes(1);
    expect(apis.trips.updateTrip).toHaveBeenLastCalledWith(
      'trip-1',
      expect.objectContaining({
        vehicle: expect.objectContaining({ pricePerGallon: 4.25 }),
        route: expect.objectContaining({ maxDriveHours: 8 }),
      }),
      1,
    );
  });

  test('entrance fees and tolls save with the trip even when the gas price is missing', async () => {
    const apis = editApis({
      trips: {
        getTrip: jest.fn().mockResolvedValue(
          tripOf(['yose', 'zion'], {
            route: STORED_ROUTE,
            vehicle: { ...SIENNA, pricePerGallon: 0 },
          }),
        ),
      },
      vehicles: { getFuelPrices: jest.fn().mockRejectedValue(failure(503)) },
    });
    renderEditor(apis);
    await waitUntilReady();

    fireEvent.click(
      screen.getByRole('button', { name: /Car and gas|mpg|Change/ }),
    );
    fireEvent.change(
      screen.getByLabelText('Entrance fees and tolls (optional)'),
      { target: { value: '35' } },
    );

    await waitFor(
      () => expect(apis.trips.updateTrip).toHaveBeenCalledTimes(1),
      SETTLED,
    );
    expect(apis.trips.updateTrip).toHaveBeenLastCalledWith(
      'trip-1',
      expect.objectContaining({ feesAndTolls: 35 }),
      0,
    );
    expect(
      jest.mocked(apis.trips.updateTrip).mock.lastCall?.[1].vehicle,
    ).toEqual({ ...SIENNA, pricePerGallon: 0 });
  });

  test.each([
    {
      edit: 'a typed mpg with the car lookup down',
      saved: undefined,
      lookup: () => Promise.reject(failure(503)),
      change: () =>
        fireEvent.change(screen.getByLabelText('Fuel economy (mpg)'), {
          target: { value: '30' },
        }),
      vehicle: { label: 'Your car', mpg: 30, passengers: 1, pricePerGallon: 0 },
    },
    {
      edit: 'more travelers in the default car',
      saved: undefined,
      lookup: () => Promise.resolve(SIENNA_SPEC),
      change: () =>
        fireEvent.click(screen.getByRole('button', { name: 'More travelers' })),
      vehicle: { ...SIENNA, passengers: 2, pricePerGallon: 0 },
    },
    {
      edit: 'a cleared gas price on a saved car',
      saved: SIENNA,
      lookup: () => Promise.resolve(SIENNA_SPEC),
      change: () =>
        fireEvent.change(screen.getByLabelText('Gas price per gallon'), {
          target: { value: '' },
        }),
      vehicle: { ...SIENNA, pricePerGallon: 0 },
    },
    {
      edit: 'a default car the trip already had, with its price out of range',
      saved: { ...SIENNA, passengers: 1 },
      lookup: () => Promise.resolve(SIENNA_SPEC),
      change: () =>
        fireEvent.change(screen.getByLabelText('Gas price per gallon'), {
          target: { value: '25' },
        }),
      vehicle: { ...SIENNA, passengers: 1, pricePerGallon: 0 },
    },
    {
      edit: 'a car without a price that goes back to one traveler',
      saved: { ...SIENNA, passengers: 2, pricePerGallon: 0 },
      lookup: () => Promise.resolve(SIENNA_SPEC),
      change: () =>
        fireEvent.click(
          screen.getByRole('button', { name: 'Fewer travelers' }),
        ),
      vehicle: { ...SIENNA, passengers: 1, pricePerGallon: 0 },
    },
    {
      edit: 'no car for an untouched default car',
      saved: undefined,
      lookup: () => Promise.resolve(SIENNA_SPEC),
      change: () =>
        fireEvent.change(
          screen.getByLabelText('Entrance fees and tolls (optional)'),
          { target: { value: '35' } },
        ),
      vehicle: undefined,
    },
  ])(
    'leaving the page with gas prices down saves $edit',
    async ({ saved, lookup, change, vehicle }) => {
      const apis = editApis({
        trips: {
          getTrip: jest
            .fn()
            .mockResolvedValue(
              tripOf(['yose', 'zion'], { route: STORED_ROUTE, vehicle: saved }),
            ),
        },
        vehicles: {
          getVehicle: jest.fn(lookup),
          getFuelPrices: jest.fn().mockRejectedValue(failure(503)),
        },
      });
      const { unmount } = renderEditor(apis);
      await waitUntilReady();

      openCarPanel();
      change();
      unmount();

      await waitFor(() =>
        expect(apis.trips.updateTrip).toHaveBeenCalledTimes(1),
      );
      expect(
        jest.mocked(apis.trips.updateTrip).mock.lastCall?.[1].vehicle,
      ).toEqual(vehicle);
    },
  );

  test.each([
    { mpg: '', leaves: false },
    { mpg: '3', leaves: false },
    { mpg: '151', leaves: true },
  ])(
    'an mpg of "$mpg" keeps the car as last saved in the next save (leaves the page: $leaves)',
    async ({ mpg, leaves }) => {
      const car = {
        label: 'Your car',
        mpg: 30,
        passengers: 2,
        pricePerGallon: 3.5,
      };
      const typeMpg = (value: string) =>
        fireEvent.change(screen.getByLabelText('Fuel economy (mpg)'), {
          target: { value },
        });
      const apis = editApis({
        trips: {
          getTrip: jest
            .fn()
            .mockResolvedValue(
              tripOf(['yose', 'zion'], { route: STORED_ROUTE, vehicle: car }),
            ),
        },
      });
      const { unmount } = renderEditor(apis);
      await waitUntilReady();
      const lastSave = () =>
        jest.mocked(apis.trips.updateTrip).mock.lastCall?.[1];

      openCarPanel();
      typeMpg('40');
      await waitFor(() => expect(lastSave()?.vehicle?.mpg).toBe(40), SETTLED);

      typeMpg(mpg);
      fireEvent.change(screen.getByLabelText('Trip name'), {
        target: { value: 'Desert loop' },
      });
      if (leaves) unmount();

      await waitFor(
        () => expect(lastSave()?.name).toBe('Desert loop'),
        SETTLED,
      );
      expect(lastSave()?.vehicle).toEqual({ ...car, mpg: 40 });
    },
  );

  test('removing a park plans the shorter route once and keeps the other parks in order', async () => {
    const apis = editApis();
    renderEditor(apis);
    await waitUntilReady();

    fireEvent.click(screen.getByRole('button', { name: 'Remove Yosemite' }));

    await waitFor(
      () => expect(apis.trips.updateTrip).toHaveBeenCalledTimes(1),
      SETTLED,
    );
    expect(apis.plan.plan).toHaveBeenCalledTimes(1);
    expect(apis.plan.plan).toHaveBeenCalledWith(
      expect.objectContaining({ parkIds: ['zion'] }),
    );
  });

  // The list hides a trip by its revision, so opening a new one must not save it.
  test('opening an empty trip and leaving saves nothing', async () => {
    const apis = editApis({
      trips: { getTrip: jest.fn().mockResolvedValue(tripOf([])) },
    });
    const { unmount } = renderEditor(apis);
    await waitUntilReady();
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS * 2));

    unmount();

    expect(apis.trips.updateTrip).not.toHaveBeenCalled();
  });

  test.each([
    { trip: 'an empty trip with no car', saved: tripOf([]) },
    {
      trip: 'a trip whose car has no price',
      saved: tripOf(['yose', 'zion'], {
        route: STORED_ROUTE,
        vehicle: { ...SIENNA, pricePerGallon: 0 },
      }),
    },
  ])(
    'gas prices that come back fill in the price of $trip without saving it',
    async ({ saved }) => {
      const getFuelPrices = jest
        .fn()
        .mockResolvedValue({
          regular: 3.5,
          midgrade: 4,
          premium: 4.5,
          diesel: 4,
        })
        .mockRejectedValueOnce(failure(503))
        .mockRejectedValueOnce(failure(503));
      const apis = editApis({
        trips: { getTrip: jest.fn().mockResolvedValue(saved) },
        vehicles: {
          getVehicle: jest.fn().mockResolvedValue(SIENNA_SPEC),
          getFuelPrices,
        },
      });
      renderEditor(apis);
      await waitUntilReady();
      openCarPanel();
      const gasPrice = screen.getByLabelText('Gas price per gallon');
      expect(gasPrice).toHaveDisplayValue('');

      // The default car and the price field each ask once more on focus.
      await waitFor(() => {
        fireEvent(window, new Event('visibilitychange'));
        expect(gasPrice).toHaveDisplayValue('3.50');
      });
      await act(() => jest.advanceTimersByTimeAsync(SETTLE_MS * 2));

      expect(apis.trips.updateTrip).not.toHaveBeenCalled();
    },
  );

  test('a saved car without a price says gas prices are unavailable while they are down', async () => {
    const apis = editApis({
      trips: {
        getTrip: jest.fn().mockResolvedValue(
          tripOf(['yose', 'zion'], {
            route: STORED_ROUTE,
            vehicle: { ...SIENNA, pricePerGallon: 0 },
          }),
        ),
      },
      vehicles: { getFuelPrices: jest.fn().mockRejectedValue(failure(503)) },
    });
    renderEditor(apis);
    await waitUntilReady();

    expect(
      await screen.findAllByText(/^Gas prices are unavailable right now/),
    ).not.toHaveLength(0);
  });

  test('more travelers in a hand-entered car with no mpg saves nothing', async () => {
    const apis = editApis({
      trips: { getTrip: jest.fn().mockResolvedValue(tripOf([])) },
      vehicles: { getVehicle: jest.fn().mockRejectedValue(failure(503)) },
    });
    renderEditor(apis);
    await waitUntilReady();

    openCarPanel();
    fireEvent.click(screen.getByRole('button', { name: 'More travelers' }));
    await act(() => jest.advanceTimersByTimeAsync(SETTLE_MS * 2));

    expect(apis.trips.updateTrip).not.toHaveBeenCalled();
  });

  const rename = () =>
    fireEvent.change(screen.getByLabelText('Trip name'), {
      target: { value: 'Desert loop' },
    });

  test.each([
    {
      change: 'parks added from Explore are',
      addedParkIds: ['bryce'],
      saves: [{ parkSelections: [{ parkId: 'bryce' }] }],
    },
    { change: 'a new name is', edit: rename, saves: [{ name: 'Desert loop' }] },
    {
      change: 'a new name, with the lookup failing, is',
      edit: rename,
      lookupFails: true,
      saves: [{ name: 'Desert loop' }],
    },
    { change: 'no change is', saves: [] },
  ])(
    '$change saved once the car lookup ends',
    async ({ addedParkIds, edit, lookupFails = false, saves }) => {
      const apis = editApis({
        trips: { getTrip: jest.fn().mockResolvedValue(tripOf([])) },
        vehicles: {
          getVehicle: jest.fn(
            () =>
              new Promise<VehicleSpec>((resolve, reject) => {
                setTimeout(
                  () =>
                    lookupFails ? reject(failure(503)) : resolve(SIENNA_SPEC),
                  SETTLE_MS * 2,
                );
              }),
          ),
        },
      });
      renderEditor(apis, {
        pathname: '/trips/trip-1/edit',
        state: { addedParkIds },
      });
      await screen.findByRole('heading', { name: 'Your trip' });
      edit?.();
      await act(() => jest.advanceTimersByTimeAsync(SETTLE_MS * 1.5));
      expect(doneButton()).toBeDisabled();
      expect(apis.trips.updateTrip).not.toHaveBeenCalled();

      await act(() => jest.advanceTimersByTimeAsync(SETTLE_MS * 2));

      expect(doneButton()).toBeEnabled();
      expect(
        jest.mocked(apis.trips.updateTrip).mock.calls.map(([, body]) => body),
      ).toEqual(saves.map((body) => expect.objectContaining(body)));
    },
  );

  test('leaving the page with a change still saves it', async () => {
    const apis = editApis();
    const { unmount } = renderEditor(apis);
    await waitUntilReady();

    fireEvent.change(screen.getByLabelText('Trip name'), {
      target: { value: 'Desert loop' },
    });
    unmount();

    await waitFor(() => expect(apis.trips.updateTrip).toHaveBeenCalledTimes(1));
    expect(apis.trips.updateTrip).toHaveBeenCalledWith(
      'trip-1',
      expect.objectContaining({ name: 'Desert loop' }),
      0,
    );
    expect(apis.plan.plan).not.toHaveBeenCalled();
  });

  test('an order chosen by the optimizer is shown and kept by the next save', async () => {
    const apis = editApis({
      trips: {
        getTrip: jest.fn().mockResolvedValue(tripOf(['yose', 'zion'])),
        getTripRoute: jest.fn(),
      },
      plan: {
        plan: jest.fn().mockResolvedValue(planResultOf(['zion', 'yose'])),
      },
    });
    renderEditor(apis);
    await waitUntilReady();
    stubGeolocation();
    fireEvent.click(
      screen.getByRole('button', { name: 'Use my current location' }),
    );
    await waitFor(
      () => expect(apis.trips.updateTrip).toHaveBeenCalledTimes(1),
      SETTLED,
    );

    await waitFor(() =>
      expect(
        screen.getAllByRole('listitem').map((item) => item.textContent),
      ).toEqual([
        expect.stringContaining('Zion'),
        expect.stringContaining('Yosemite'),
      ]),
    );
    setGasPrice('4.25');

    await waitFor(
      () => expect(apis.trips.updateTrip).toHaveBeenCalledTimes(2),
      SETTLED,
    );
    expect(apis.plan.plan).toHaveBeenCalledTimes(1);
  });

  test.each([
    [
      'the plan fails',
      () => ({ plan: jest.fn().mockRejectedValue(failure(500)) }),
      /Couldn't plan the route/,
    ],
    [
      'Leave on is outside the window',
      null,
      /Leave on date within the next 7 days/,
    ],
  ])(
    'when %s, the parks are still saved and the problem is shown',
    async (_, planStub, problem) => {
      const pastTrip = {
        ...routedTrip(),
        tripDetails: [{ ...routedTrip().tripDetails[0]!, date: '2026-01-05' }],
      };
      const apis = editApis({
        plan: planStub ? planStub() : {},
        trips: planStub
          ? {}
          : { getTrip: jest.fn().mockResolvedValue(pastTrip) },
      });
      renderEditor(apis);
      await waitUntilReady();

      fireEvent.click(screen.getByRole('button', { name: 'Remove Yosemite' }));

      await waitFor(
        () => expect(apis.trips.updateTrip).toHaveBeenCalledTimes(1),
        SETTLED,
      );
      const [, body] = (apis.trips.updateTrip as jest.Mock).mock.calls[0];
      expect(
        body.parkSelections.map((s: { parkId: string }) => s.parkId),
      ).toEqual(['zion']);
      expect(body.route).toBeUndefined();
      expect(await screen.findByText(problem)).toBeInTheDocument();
    },
  );

  test.each([
    [
      'visibilitychange',
      () => {
        Object.defineProperty(document, 'visibilityState', {
          configurable: true,
          value: 'hidden',
        });
        document.dispatchEvent(new Event('visibilitychange'));
      },
    ],
    ['pagehide', () => window.dispatchEvent(new Event('pagehide'))],
  ])('a change not yet settled is saved on %s', async (_, leave) => {
    const apis = editApis();
    renderEditor(apis);
    await waitUntilReady();
    fireEvent.change(screen.getByLabelText('Trip name'), {
      target: { value: 'Desert loop' },
    });

    leave();

    await waitFor(
      () => expect(apis.trips.updateTrip).toHaveBeenCalledTimes(1),
      { timeout: SETTLE_MS / 2 },
    );
    expect(apis.trips.updateTrip).toHaveBeenCalledWith(
      'trip-1',
      expect.objectContaining({ name: 'Desert loop' }),
      0,
    );
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
  });

  test('picks handed over by Explore stay in the draft until the first save, then clear', async () => {
    const apis = editApis();
    renderEditor(
      apis,
      { pathname: '/trips/trip-1/edit', state: { addedParkIds: ['bryce'] } },
      ['bryce'],
    );
    await waitUntilReady();
    expect(screen.getByTestId('picks')).toHaveTextContent('bryce');

    await waitFor(
      () => expect(apis.trips.updateTrip).toHaveBeenCalledTimes(1),
      SETTLED,
    );

    await waitFor(() =>
      expect(screen.getByTestId('picks')).toBeEmptyDOMElement(),
    );
  });

  test('leaving before the trip has loaded saves nothing and keeps the picks', async () => {
    const apis = editApis({
      trips: { getTripRoute: jest.fn(() => new Promise(() => {})) },
    });
    const { unmount } = renderEditor(
      apis,
      { pathname: '/trips/trip-1/edit', state: { addedParkIds: ['bryce'] } },
      ['bryce'],
    );
    await screen.findByRole('heading', { name: 'Your trip' });

    expect(screen.getByTestId('picks')).toHaveTextContent('bryce');
    unmount();

    expect(apis.trips.updateTrip).not.toHaveBeenCalled();
  });

  test('a route first planned after the user moved a park keeps that order', async () => {
    const apis = editApis({
      trips: {
        getTrip: jest.fn().mockResolvedValue(tripOf(['yose', 'zion'])),
        getTripRoute: jest.fn(),
      },
    });
    renderEditor(apis);
    await waitUntilReady();
    await dragWithKeyboard('Zion', 'ArrowUp');
    stubGeolocation();
    fireEvent.click(
      screen.getByRole('button', { name: 'Use my current location' }),
    );

    await waitFor(
      () => expect(apis.plan.plan).toHaveBeenCalledTimes(1),
      SETTLED,
    );

    expect(apis.plan.plan).toHaveBeenCalledWith(
      expect.objectContaining({ parkIds: ['zion', 'yose'], keepOrder: true }),
    );
  });

  test('renaming a trip saved before routes keeps its days and undated parks undated', async () => {
    const dayOne = tripOf(['yose']).tripDetails[0]!;
    const dayTwo = tripOf(['zion']).tripDetails[0]!;
    const legacy = tripOf([], {
      tripDetails: [
        { ...dayOne, date: '2026-12-10' },
        { ...dayTwo, date: '2026-12-11' },
      ],
    });
    const apis = editApis({
      trips: {
        getTrip: jest.fn().mockResolvedValue(legacy),
        getTripRoute: jest.fn(),
      },
    });
    renderEditor(apis);
    await waitUntilReady();

    fireEvent.change(screen.getByLabelText('Trip name'), {
      target: { value: 'Desert loop' },
    });

    await waitFor(
      () => expect(apis.trips.updateTrip).toHaveBeenCalledTimes(1),
      SETTLED,
    );
    expect(apis.trips.updateTrip).toHaveBeenCalledWith(
      'trip-1',
      expect.objectContaining({
        parkSelections: [
          { parkId: 'yose', visitDate: '2026-12-10' },
          { parkId: 'zion', visitDate: '2026-12-11' },
        ],
      }),
      0,
    );
  });

  test('renaming a trip with no dates keeps its parks undated', async () => {
    const apis = editApis({
      trips: {
        getTrip: jest.fn().mockResolvedValue(tripOf(['yose'])),
        getTripRoute: jest.fn(),
      },
    });
    renderEditor(apis);
    await waitUntilReady();

    fireEvent.change(screen.getByLabelText('Trip name'), {
      target: { value: 'Desert loop' },
    });

    await waitFor(
      () => expect(apis.trips.updateTrip).toHaveBeenCalledTimes(1),
      SETTLED,
    );
    expect(apis.trips.updateTrip).toHaveBeenCalledWith(
      'trip-1',
      expect.objectContaining({ parkSelections: [{ parkId: 'yose' }] }),
      0,
    );
  });

  test('Done saves a pending change at once and opens the trip', async () => {
    const apis = editApis();
    renderEditor(apis);
    await waitUntilReady();
    fireEvent.change(screen.getByLabelText('Trip name'), {
      target: { value: 'Desert loop' },
    });

    fireEvent.click(doneButton());

    await waitFor(() =>
      expect(screen.getByTestId('path').textContent).toBe('/trips/trip-1'),
    );
    expect(apis.trips.updateTrip).toHaveBeenCalledTimes(1);
  });

  test('parks added from Explore join the trip and save, and the address no longer carries them', async () => {
    const apis = editApis();
    renderEditor(apis, {
      pathname: '/trips/trip-1/edit',
      state: { addedParkIds: ['bryce', 'zion'] },
    });
    await waitUntilReady();

    expect(await screen.findByText('Bryce Canyon')).toBeInTheDocument();
    await waitFor(
      () => expect(apis.trips.updateTrip).toHaveBeenCalledTimes(1),
      SETTLED,
    );
    expect(apis.plan.plan).toHaveBeenCalledWith(
      expect.objectContaining({ parkIds: ['yose', 'zion', 'bryce'] }),
    );
  });

  test.each([
    ['says so and offers Try again', 500, 'Try again', /Couldn't save/],
    [
      'asks to reload when the trip changed elsewhere',
      412,
      'Reload',
      new RegExp(STALE_TRIP_MESSAGE),
    ],
  ])('a failed save %s', async (_, status, action, message) => {
    const apis = editApis({
      trips: { updateTrip: jest.fn().mockRejectedValue(failure(status)) },
    });
    renderEditor(apis);
    await waitUntilReady();

    fireEvent.change(screen.getByLabelText('Trip name'), {
      target: { value: 'Desert loop' },
    });

    const statusLine = await screen.findByText(message, undefined, SETTLED);
    expect(
      within(statusLine).getByRole('button', { name: action }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Trip name')).toHaveValue('Desert loop');
  });

  test('Delete trip asks first, then removes the trip and its offline copy, and lands on My trips with an Undo bar', async () => {
    const cache = stubCacheStorage();
    const deleteTrip = jest.fn().mockResolvedValue(undefined);
    const apis = editApis({
      trips: {
        deleteTrip,
        getTrip: jest
          .fn()
          .mockResolvedValue({ ...routedTrip(), name: 'Desert loop' }),
      },
    });
    renderEditor(apis);
    await waitUntilReady();

    fireEvent.click(screen.getByRole('button', { name: 'Delete trip' }));
    expect(deleteTrip).not.toHaveBeenCalled();
    expect(screen.getByText('Delete "Desert loop"?')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText(/Deleted "Desert loop"\./)).toBeVisible();
    expect(deleteTrip).toHaveBeenCalledWith('trip-1');
    await waitFor(() =>
      expect(cache.delete).toHaveBeenCalledWith('/api/trips/trip-1'),
    );
  });

  test('a trip that is not yours cannot be edited', async () => {
    const apis = editApis({
      trips: {
        getTrip: jest
          .fn()
          .mockResolvedValue({ ...routedTrip(), isOwner: false }),
      },
    });
    renderEditor(apis);

    expect(
      await screen.findByRole('heading', { name: "You can't edit this trip." }),
    ).toBeInTheDocument();
  });

  test('client code never touches localStorage', async () => {
    const spy = jest.spyOn(Storage.prototype, 'setItem');
    const apis = editApis();
    renderEditor(apis);
    await waitUntilReady();

    fireEvent.change(screen.getByLabelText('Trip name'), {
      target: { value: 'Desert loop' },
    });
    await waitFor(
      () => expect(apis.trips.updateTrip).toHaveBeenCalled(),
      SETTLED,
    );

    expect(spy).not.toHaveBeenCalled();
  });
});
