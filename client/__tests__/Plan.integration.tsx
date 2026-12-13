import {
  render,
  renderHook,
  screen,
  fireEvent,
  waitFor,
  act,
  within,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link, MemoryRouter, Route, Routes, useNavigate } from 'react-router';
import Plan from '../src/pages/Plan';
import { ApiProvider, type Apis } from '../src/api/ApiProvider';
import { PlanApi } from '../src/api/PlanApi';
import { DEFAULT_PASSENGERS } from '../src/lib/fuel';
import { useSaveTrip } from '../src/queries/trips';
import { unusedApis } from './support/unusedApis';
import {
  TripDraftProvider,
  useTripDraft,
} from '../src/contexts/TripDraftContext';
import type {
  ParkSelection,
  Place,
  PlanResult,
  StoredRoute,
  Trip,
  TripRoute,
  VehicleSpec,
} from '../src/types';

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

const DENVER: Place = {
  placeId: 'denver-id',
  label: 'Denver, CO',
  lat: 39.74,
  lon: -104.99,
};
const DENVER_SUGGESTION = { placeId: DENVER.placeId, label: DENVER.label };
const SELECTIONS: ParkSelection[] = [
  { parkId: 'yose', visitDate: '2026-12-06' },
  { parkId: 'zion', visitDate: '2026-12-06' },
];

const SIENNA: VehicleSpec = {
  vehicleId: 48904,
  label: '2025 Toyota Sienna 2WD',
  mpg: 36,
  cityMpg: 36,
  highwayMpg: 36,
  fuelType: 'Regular Gasoline',
  vehicleClass: 'Minivan - 2WD',
  bodyType: 'minivan',
};
const RAM: VehicleSpec = {
  vehicleId: 4321,
  label: '2023 Ram 2500 4WD',
  mpg: 18,
  cityMpg: 16,
  highwayMpg: 21,
  fuelType: 'Diesel',
  vehicleClass: 'Standard Pickup Trucks 4WD',
  bodyType: 'pickup',
};
const PRICES = { regular: 3.64, midgrade: 4.2, premium: 4.8, diesel: 4.1 };

const tripRoute = (dayCount: number): TripRoute => ({
  start: DENVER,
  end: DENVER,
  roundTrip: true,
  maxDriveHours: 6,
  geometry: [],
  days: Array.from({ length: dayCount }, (_, index) => ({
    date: `2026-12-${String(7 + index).padStart(2, '0')}`,
    parkIds: [index === 0 ? 'yose' : 'zion'],
    driveMinutes: index === 0 ? 270 : 150,
    distanceMiles: index === 0 ? 210 : 90,
    longDrive: false,
  })),
});
const planResult = (daysNeeded: number): PlanResult => ({
  route: tripRoute(Math.min(daysNeeded, 2)),
  parkSelections: [
    { parkId: 'yose', visitDate: '2026-12-07' },
    { parkId: 'zion', visitDate: '2026-12-08' },
  ],
  daysNeeded,
});

const inDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toLocaleDateString('en-CA');
};

const menu = (...values: string[]) =>
  values.map((value) => ({ text: value, value }));

const stubApis = (
  overrides: {
    plan?: Partial<Apis['plan']>;
    vehicles?: Partial<Apis['vehicles']>;
  } = {},
): Apis => ({
  auth: unusedApis.auth,
  favorites: unusedApis.favorites,
  parks: {
    getParks: jest.fn(),
    getParksByIds: jest.fn().mockResolvedValue([]),
    getPins: jest.fn(),
    getAlerts: jest.fn().mockResolvedValue([]),
  },
  trips: {
    getTrip: jest.fn(),
    listTrips: jest.fn(),
    createTrip: jest.fn(),
    updateTrip: jest.fn(),
    getTripRoute: jest.fn(),
  },
  plan: {
    plan: jest.fn().mockResolvedValue(planResult(2)),
    searchPlaces: jest.fn().mockResolvedValue([DENVER_SUGGESTION]),
    resolvePlace: jest.fn().mockResolvedValue(DENVER),
    reversePlace: jest.fn().mockResolvedValue(DENVER),
    ...overrides.plan,
  },
  vehicles: {
    getYears: jest.fn().mockResolvedValue(menu('2023', '2025')),
    getMakes: jest.fn().mockResolvedValue(menu('Ram')),
    getModels: jest.fn().mockResolvedValue(menu('2500')),
    getOptions: jest
      .fn()
      .mockResolvedValue([{ text: 'Auto 6-spd, diesel', value: '4321' }]),
    getVehicle: jest.fn((id: number) =>
      Promise.resolve(id === SIENNA.vehicleId ? SIENNA : RAM),
    ),
    getFuelPrices: jest.fn().mockResolvedValue(PRICES),
    ...overrides.vehicles,
  },
  forecast: { getForecast: jest.fn() },
});

const newQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });

const SaveButton = () => {
  const { parkSelections } = useTripDraft();
  const { mutate } = useSaveTrip();
  return (
    <button
      type='button'
      onClick={() => mutate({ parkSelections })}
    >
      Create trip
    </button>
  );
};
const DraftProbe = () => {
  const { parkSelections, plannedRoute, vehicle } = useTripDraft();
  return (
    <div>
      <SaveButton />
      parks page:{' '}
      {parkSelections.map((p) => `${p.parkId}@${p.visitDate}`).join(',')}
      {plannedRoute ? ' with route' : ' without route'}
      {vehicle ? ` in ${vehicle.label}` : ''}
      <Link to='/plan'>Open plan</Link>
    </div>
  );
};

const renderPlan = (
  apis: Apis = stubApis(),
  entries: string[] = ['/plan'],
  selections: ParkSelection[] = SELECTIONS,
) =>
  render(
    <QueryClientProvider client={newQueryClient()}>
      <ApiProvider apis={apis}>
        <TripDraftProvider initialSelections={selections}>
          <MemoryRouter
            initialEntries={entries}
            initialIndex={entries.length - 1}
          >
            <Routes>
              <Route
                path='/plan'
                element={<Plan />}
              />
              <Route
                path='/parks'
                element={<DraftProbe />}
              />
              <Route
                path='/'
                element={<p>home page</p>}
              />
            </Routes>
          </MemoryRouter>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );

const stubGeolocation = (outcome: 'granted' | 'denied') =>
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: (
        onSuccess: (position: unknown) => void,
        onError: (error: unknown) => void,
      ) =>
        outcome === 'granted'
          ? onSuccess({
              coords: { latitude: DENVER.lat, longitude: DENVER.lon },
            })
          : onError({ code: 1, message: 'User denied Geolocation' }),
    },
  });

const locateStart = async () => {
  stubGeolocation('granted');
  fireEvent.click(
    await screen.findByRole('button', { name: 'Use my current location' }),
  );
  await waitFor(() =>
    expect(screen.getByLabelText('Start')).toHaveValue(DENVER.label),
  );
};

const planRoute = async () => {
  await locateStart();
  fireEvent.click(screen.getByRole('button', { name: 'Plan my route' }));
};

const pickCar = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Change' }));
  await screen.findByRole('option', { name: '2023' });
  fireEvent.change(await screen.findByLabelText('Year'), {
    target: { value: '2023' },
  });
  await screen.findByRole('option', { name: 'Ram' });
  fireEvent.change(screen.getByLabelText('Make'), { target: { value: 'Ram' } });
  await screen.findByRole('option', { name: '2500' });
  fireEvent.change(screen.getByLabelText('Model'), {
    target: { value: '2500' },
  });
  await screen.findByRole('option', { name: 'Auto 6-spd, diesel' });
  fireEvent.change(screen.getByLabelText('Trim'), {
    target: { value: '4321' },
  });
};

describe('Plan screen', () => {
  test('loads the default Sienna with its mpg and the regular-gas national price', async () => {
    renderPlan();

    expect(
      await screen.findByText('2025 Toyota Sienna 2WD'),
    ).toBeInTheDocument();
    expect(screen.getByText('36 mpg')).toBeInTheDocument();
    expect(screen.getByText('Regular Gasoline')).toBeInTheDocument();
    expect(screen.getByLabelText('Gas price per gallon')).toHaveValue(3.64);
    expect(screen.getByRole('status', { name: 'Travelers' })).toHaveTextContent(
      '7',
    );
  });

  test('the car card shows the vehicle class and a Change button', async () => {
    renderPlan();

    expect(await screen.findByText('Minivan - 2WD')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Change' })).toBeInTheDocument();
  });

  test('has a Road trip title and a back button that returns to the previous page', async () => {
    renderPlan(stubApis(), ['/parks', '/plan']);

    expect(
      screen.getByRole('heading', { name: 'Road trip' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(await screen.findByText(/^parks page:/)).toBeInTheDocument();
  });

  test('opening the plan from another page titles it and focuses the Road trip heading', async () => {
    renderPlan(stubApis(), ['/parks']);

    fireEvent.click(screen.getByRole('link', { name: 'Open plan' }));

    expect(document.title).toBe('Plan your trip · Trailblzrs');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Road trip' }),
    ).toHaveFocus();
  });

  test('back on a freshly opened page goes home', async () => {
    renderPlan();

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(await screen.findByText('home page')).toBeInTheDocument();
  });

  test('Plan my route is disabled until a start point is chosen', async () => {
    renderPlan();
    await screen.findByText('36 mpg');

    expect(
      screen.getByRole('button', { name: 'Plan my route' }),
    ).toBeDisabled();
    await locateStart();
    expect(screen.getByRole('button', { name: 'Plan my route' })).toBeEnabled();
  });

  test('Round trip is selected by default and One-way asks for an end point', async () => {
    const apis = stubApis();
    renderPlan(apis);
    await screen.findByText('36 mpg');
    expect(screen.getByRole('radio', { name: 'Round trip' })).toBeChecked();
    expect(screen.queryByLabelText('End')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: 'One-way' }));
    expect(screen.getByRole('radio', { name: 'One-way' })).toBeChecked();
    await locateStart();
    expect(
      screen.getByRole('button', { name: 'Plan my route' }),
    ).toBeDisabled();

    const end = screen.getByLabelText('End');
    fireEvent.change(end, { target: { value: 'den' } });
    fireEvent.click(await screen.findByRole('button', { name: DENVER.label }));
    await waitFor(() => expect(end).toHaveValue(DENVER.label));
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Plan my route' }),
      ).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Plan my route' }));

    await waitFor(() =>
      expect(apis.plan.plan).toHaveBeenCalledWith(
        expect.objectContaining({ roundTrip: false, end: DENVER }),
      ),
    );
  });

  test('the daily drive slider runs from 1 to 12 hours, starts at 6 and is sent with the plan', async () => {
    const apis = stubApis();
    renderPlan(apis);
    await screen.findByText('36 mpg');
    const slider = screen.getByRole('slider', { name: 'Max driving per day' });
    expect(slider).toHaveAttribute('min', '1');
    expect(slider).toHaveAttribute('max', '12');
    expect(slider).toHaveValue('6');
    expect(screen.getByText('6 h')).toBeInTheDocument();

    fireEvent.change(slider, { target: { value: '9' } });
    expect(screen.getByText('9 h')).toBeInTheDocument();
    expect(slider.style.getPropertyValue('--fill')).toMatch(/^72\.7/);
    await planRoute();

    await waitFor(() =>
      expect(apis.plan.plan).toHaveBeenCalledWith(
        expect.objectContaining({ maxDriveHours: 9 }),
      ),
    );
  });

  test('the travelers stepper changes the head count between 1 and 15', async () => {
    renderPlan();
    await screen.findByText('36 mpg');
    const travelers = screen.getByRole('status', { name: 'Travelers' });

    fireEvent.click(screen.getByRole('button', { name: 'Fewer travelers' }));
    expect(travelers).toHaveTextContent('6');
    fireEvent.click(screen.getByRole('button', { name: 'More travelers' }));
    fireEvent.click(screen.getByRole('button', { name: 'More travelers' }));
    expect(travelers).toHaveTextContent('8');

    for (let step = 0; step < 10; step += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'More travelers' }));
    }
    expect(travelers).toHaveTextContent('15');
    expect(
      screen.getByRole('button', { name: 'More travelers' }),
    ).toBeDisabled();
    for (let step = 0; step < 20; step += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Fewer travelers' }));
    }
    expect(travelers).toHaveTextContent('1');
    expect(
      screen.getByRole('button', { name: 'Fewer travelers' }),
    ).toBeDisabled();
  });

  type CarPick = {
    outcome: string;
    vehicles: Partial<Apis['vehicles']>;
    car: string;
    mpg: string;
    fuel: string;
    gasPrice: string;
    estimate: string;
    alert: string | null;
    typedPriceCost: string;
  };

  test.each<CarPick>([
    {
      outcome: 'spec and prices load',
      vehicles: {},
      car: '2023 Ram 2500 4WD',
      mpg: '18 mpg',
      fuel: 'Diesel',
      gasPrice: '4.10',
      estimate: '16.7 gal',
      alert: null,
      typedPriceCost: '$66.67',
    },
    {
      outcome: 'prices fail',
      vehicles: {
        getFuelPrices: jest.fn().mockRejectedValue(new Error('503')),
      },
      car: '2023 Ram 2500 4WD',
      mpg: '18 mpg',
      fuel: 'Diesel',
      gasPrice: '',
      estimate:
        'Gas prices are unavailable. Enter a gas price to estimate fuel cost',
      alert: null,
      typedPriceCost: '$66.67',
    },
    {
      outcome: 'spec fails',
      vehicles: {
        getVehicle: jest.fn((id: number) =>
          id === SIENNA.vehicleId
            ? Promise.resolve(SIENNA)
            : Promise.reject(new Error('down')),
        ),
      },
      car: '2025 Toyota Sienna 2WD',
      mpg: '36 mpg',
      fuel: 'Regular Gasoline',
      gasPrice: '3.64',
      estimate: '8.3 gal',
      alert: 'Could not load car data. Try again later.',
      typedPriceCost: '$33.33',
    },
  ])(
    'car picker: when $outcome, the car and fuel estimate follow',
    async ({
      vehicles,
      car,
      mpg,
      fuel,
      gasPrice,
      estimate,
      alert,
      typedPriceCost,
    }) => {
      renderPlan(stubApis({ vehicles }));
      await screen.findByText('36 mpg');
      await pickCar();
      await planRoute();

      expect(
        await screen.findByRole('region', { name: 'Fuel estimate' }),
      ).toHaveTextContent(estimate);
      expect(screen.getByText(car)).toBeInTheDocument();
      expect(screen.getByText(mpg)).toBeInTheDocument();
      expect(screen.getByText(fuel)).toBeInTheDocument();
      expect(screen.getByLabelText('Gas price per gallon')).toHaveDisplayValue(
        gasPrice,
      );
      expect(screen.queryByText(/NaN|\$0\.00/)).not.toBeInTheDocument();
      if (alert) expect(screen.getByRole('alert')).toHaveTextContent(alert);

      fireEvent.change(screen.getByLabelText('Gas price per gallon'), {
        target: { value: '4' },
      });

      expect(
        screen.getByRole('region', { name: 'Fuel estimate' }),
      ).toHaveTextContent(typedPriceCost);
    },
  );

  test('the gas price keeps what is typed while focused and shows two decimals once it loses focus', async () => {
    renderPlan();
    await pickCar();
    const gas = await screen.findByLabelText('Gas price per gallon');
    await screen.findByText('2023 Ram 2500 4WD');

    expect(gas).toHaveDisplayValue('4.10');

    fireEvent.focus(gas);
    fireEvent.change(gas, { target: { value: '5' } });

    expect(gas).toHaveDisplayValue('5');

    fireEvent.blur(gas);

    expect(gas).toHaveDisplayValue('5.00');
  });

  test('car picker: editing the gas price keeps the chosen car', async () => {
    renderPlan();
    await pickCar();
    await screen.findByText('2023 Ram 2500 4WD');

    fireEvent.change(screen.getByLabelText('Gas price per gallon'), {
      target: { value: '5' },
    });

    expect(screen.getByLabelText('Gas price per gallon')).toHaveValue(5);
    expect(screen.getByText('2023 Ram 2500 4WD')).toBeInTheDocument();
    expect(screen.getByText('Standard Pickup Trucks 4WD')).toBeInTheDocument();
    expect(screen.getByText('18 mpg')).toBeInTheDocument();
  });

  test('the Current button fills the start via reverse geocode', async () => {
    const apis = stubApis();
    renderPlan(apis);
    expect(await screen.findByText('Current')).toBeInTheDocument();

    await locateStart();

    expect(apis.plan.reversePlace).toHaveBeenCalledWith(DENVER.lat, DENVER.lon);
  });

  test('denied location shows the place search', async () => {
    const apis = stubApis();
    renderPlan(apis);
    stubGeolocation('denied');

    fireEvent.click(
      await screen.findByRole('button', { name: 'Use my current location' }),
    );
    expect(
      await screen.findByText(/Location is off for this site/),
    ).toBeInTheDocument();

    const search = screen.getByLabelText('Start');
    fireEvent.change(search, { target: { value: 'de' } });
    fireEvent.change(search, { target: { value: 'den' } });
    const result = await screen.findByRole('button', { name: DENVER.label });
    fireEvent.click(result);

    expect(apis.plan.searchPlaces).toHaveBeenCalledTimes(1);
    expect(apis.plan.searchPlaces).toHaveBeenCalledWith('den', 't1');
    await waitFor(() =>
      expect(apis.plan.resolvePlace).toHaveBeenCalledWith('denver-id', 't1'),
    );
    expect(search).toHaveValue(DENVER.label);
    expect(search).toHaveFocus();
  });

  test('Plan shows total miles, per-day drive time and miles, and the fuel estimate for the chosen car', async () => {
    const apis = stubApis();
    renderPlan(apis);
    await screen.findByText('36 mpg');

    await planRoute();

    expect(
      await screen.findByText('Total distance: 300 mi'),
    ).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Route plan' })).toHaveFocus();
    expect(screen.getByText('Day 1: 4 h 30 min, 210 mi')).toBeInTheDocument();
    expect(screen.getByText('Day 2: 2 h 30 min, 90 mi')).toBeInTheDocument();
    const estimate = screen.getByRole('region', { name: 'Fuel estimate' });
    expect(estimate).toHaveTextContent('Estimated fuel · 300 mi round trip');
    expect(within(estimate).getByText('$30.33')).toBeInTheDocument();
    expect(within(estimate).getByText('8.3 gal')).toBeInTheDocument();
    expect(within(estimate).getByText('$4.33')).toBeInTheDocument();
    expect(within(estimate).getByText('per person')).toBeInTheDocument();
    expect(within(estimate).getByText('2 days')).toBeInTheDocument();
    expect(within(estimate).getByText('2 parks')).toBeInTheDocument();
    expect(apis.plan.plan).toHaveBeenCalledWith(
      expect.objectContaining({
        start: DENVER,
        roundTrip: true,
        parkIds: ['yose', 'zion'],
        maxDriveHours: 6,
      }),
    );
  });

  test('26 parks disable Plan my route, show the limit and send no request', async () => {
    const apis = stubApis();
    const parks = Array.from({ length: 26 }, (_, index) => ({
      parkId: `park${index}`,
      visitDate: '2026-12-06',
    }));
    renderPlan(apis, ['/plan'], parks);
    await screen.findByText('36 mpg');
    await locateStart();

    expect(
      screen.getByRole('button', { name: 'Plan my route' }),
    ).toBeDisabled();
    expect(
      screen.getByText('Plan up to 25 parks at a time'),
    ).toBeInTheDocument();
    expect(apis.plan.plan).not.toHaveBeenCalled();
  });

  test('25 parks can be planned and show no limit message', async () => {
    const apis = stubApis();
    const parks = Array.from({ length: 25 }, (_, index) => ({
      parkId: `park${index}`,
      visitDate: '2026-12-06',
    }));
    renderPlan(apis, ['/plan'], parks);
    await screen.findByText('36 mpg');
    await locateStart();

    expect(screen.getByRole('button', { name: 'Plan my route' })).toBeEnabled();
    expect(
      screen.queryByText('Plan up to 25 parks at a time'),
    ).not.toBeInTheDocument();
  });

  test('Plan shows the trip map for the planned route', async () => {
    const apis = stubApis();
    renderPlan(apis);
    await screen.findByText('36 mpg');
    expect(screen.queryByTestId('trip-map')).not.toBeInTheDocument();

    await planRoute();

    expect(await screen.findByTestId('trip-map')).toBeInTheDocument();
    expect(apis.parks.getParksByIds).toHaveBeenCalledWith(['yose', 'zion']);
  });

  test('daysNeeded 16 shows the limit message and disables "Use this plan"', async () => {
    renderPlan(
      stubApis({ plan: { plan: jest.fn().mockResolvedValue(planResult(16)) } }),
    );

    await planRoute();

    expect(
      await screen.findByText(
        'This trip needs 16 days; the limit is 14. Remove a park or raise the daily drive limit.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Use this plan' }),
    ).toBeDisabled();
  });

  test('503 shows the unavailable copy and a "Pick dates by hand" link back to /parks', async () => {
    const http = {
      get: jest.fn().mockResolvedValue({
        data: { success: true, data: { place: DENVER } },
      }),
      post: jest.fn().mockRejectedValue({ response: { status: 503 } }),
    };
    renderPlan({ ...stubApis(), plan: new PlanApi(http) });

    await planRoute();

    expect(
      await screen.findByText(
        'Route planning is unavailable right now. You can still pick dates by hand.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Pick dates by hand' }),
    ).toHaveAttribute('href', '/parks');
  });

  test('a failed plan request shows the generic error and no result', async () => {
    renderPlan(
      stubApis({
        plan: { plan: jest.fn().mockRejectedValue(new Error('boom')) },
      }),
    );

    await planRoute();

    expect(
      await screen.findByText('Could not plan the route. Try again.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Pick dates by hand' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Total distance/)).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Route plan' })).toHaveFocus();
  });

  test('vehicle lookup failure falls back to a manual mpg field', async () => {
    renderPlan(
      stubApis({
        vehicles: {
          getVehicle: jest.fn().mockRejectedValue(new Error('down')),
        },
      }),
    );

    fireEvent.change(
      await screen.findByLabelText('Combined miles per gallon'),
      {
        target: { value: '25' },
      },
    );
    await planRoute();

    expect(await screen.findByText('12.0 gal')).toBeInTheDocument();
  });

  test('an emptied gas price asks for one and a typed price replaces the lookup', async () => {
    renderPlan();
    await screen.findByText('36 mpg');
    await planRoute();
    await screen.findByText('8.3 gal');
    const gas = screen.getByLabelText('Gas price per gallon');

    fireEvent.change(gas, { target: { value: '' } });

    expect(screen.queryByText(/NaN/)).not.toBeInTheDocument();
    expect(screen.queryByText('8.3 gal')).not.toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Fuel estimate' }),
    ).toHaveTextContent('Enter a gas price to estimate fuel cost');
    expect(
      screen.getByRole('button', { name: 'Use this plan' }),
    ).toBeDisabled();

    fireEvent.change(gas, { target: { value: '0' } });

    expect(
      screen.getByRole('button', { name: 'Use this plan' }),
    ).toBeDisabled();

    fireEvent.change(gas, { target: { value: '5' } });

    expect(screen.getByText('$41.67')).toBeInTheDocument();
  });

  const typeInto = (label: string, value: string) => {
    const field = screen.getByLabelText(label);
    fireEvent.change(field, { target: { value } });
    return field;
  };
  const planButton = () =>
    screen.getByRole('button', { name: 'Plan my route' });
  const failVehicleLookup = () =>
    stubApis({
      vehicles: { getVehicle: jest.fn().mockRejectedValue(new Error('down')) },
    });
  const manyParks = Array.from({ length: 26 }, (_, index) => ({
    parkId: `park${index}`,
    visitDate: '2026-12-06',
  }));

  type BlockedControl = {
    problem: string;
    selections?: ParkSelection[];
    apis?: () => Apis;
    arrange: () => Promise<HTMLElement>;
    message: string;
  };

  test.each<BlockedControl>([
    {
      problem: 'no parks',
      selections: [],
      arrange: async () => planButton(),
      message: 'Pick at least one park',
    },
    {
      problem: '26 parks',
      selections: manyParks,
      arrange: async () => planButton(),
      message: 'Pick 25 parks or fewer',
    },
    {
      problem: 'no start point',
      arrange: async () => planButton(),
      message: 'Add a start point',
    },
    {
      problem: 'a one-way trip with no end point',
      arrange: async () => {
        await locateStart();
        fireEvent.click(screen.getByRole('radio', { name: 'One-way' }));
        return planButton();
      },
      message: 'Add an end point',
    },
    {
      problem: 'a Leave on date past the next 7 days',
      arrange: async () => {
        await locateStart();
        typeInto('Leave on', inDays(10));
        return planButton();
      },
      message: 'Pick a Leave on date within the next 7 days',
    },
    ...['0', '-5', 'abc'].flatMap((value) => [
      {
        problem: `a gas price of ${value}`,
        arrange: async () => typeInto('Gas price per gallon', value),
        message: 'Enter a gas price above $0',
      },
      {
        problem: `an MPG of ${value}`,
        apis: failVehicleLookup,
        arrange: async () => {
          typeInto('Combined miles per gallon', '25');
          return typeInto('Combined miles per gallon', value);
        },
        message: 'Enter miles per gallon above 0',
      },
    ]),
  ])(
    '$problem is named next to the control it blocks',
    async ({ selections = SELECTIONS, apis = stubApis, arrange, message }) => {
      renderPlan(apis(), ['/plan'], selections);
      await screen.findByLabelText('Gas price per gallon');

      const control = await arrange();

      expect(control).toHaveAccessibleDescription(message);
      expect(screen.getByText(message)).toBeVisible();
    },
  );

  test('an electric car shows no fuel estimate', async () => {
    renderPlan(
      stubApis({
        vehicles: {
          getVehicle: jest
            .fn()
            .mockResolvedValue({ ...SIENNA, fuelType: 'Electricity' }),
        },
      }),
    );
    await screen.findByText('Electricity');
    await planRoute();

    expect(
      await screen.findByText('Total distance: 300 mi'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('No fuel estimate for Electricity cars.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/gal$/)).not.toBeInTheDocument();
  });

  test('"Use this plan" fills selections with planned dates and returns to /parks', async () => {
    renderPlan();
    await screen.findByText('36 mpg');
    await planRoute();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Use this plan' }),
    );

    expect(
      await screen.findByText(
        'parks page: yose@2026-12-07,zion@2026-12-08 with route in 2025 Toyota Sienna 2WD',
      ),
    ).toBeInTheDocument();
  });
});

describe('leaving the plan page', () => {
  const leaveAndReturn = async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    fireEvent.click(await screen.findByRole('link', { name: 'Open plan' }));
  };

  test('keeps the start, end, Leave on, route settings, mpg, gas price and travelers', async () => {
    renderPlan(
      stubApis({
        vehicles: {
          getVehicle: jest.fn().mockRejectedValue(new Error('down')),
        },
      }),
      ['/parks', '/plan'],
    );
    fireEvent.change(
      await screen.findByLabelText('Combined miles per gallon'),
      { target: { value: '25' } },
    );
    fireEvent.change(screen.getByLabelText('Gas price per gallon'), {
      target: { value: '4.5' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Fewer travelers' }));
    fireEvent.change(screen.getByLabelText('Leave on'), {
      target: { value: inDays(2) },
    });
    fireEvent.click(screen.getByRole('radio', { name: 'One-way' }));
    fireEvent.change(
      screen.getByRole('slider', { name: 'Max driving per day' }),
      { target: { value: '9' } },
    );
    await locateStart();
    fireEvent.change(screen.getByLabelText('End'), {
      target: { value: 'den' },
    });
    fireEvent.click(await screen.findByRole('button', { name: DENVER.label }));
    await waitFor(() =>
      expect(screen.getByLabelText('End')).toHaveValue(DENVER.label),
    );

    await leaveAndReturn();

    expect(await screen.findByLabelText('Start')).toHaveValue(DENVER.label);
    expect(screen.getByLabelText('End')).toHaveValue(DENVER.label);
    expect(screen.getByLabelText('Leave on')).toHaveValue(inDays(2));
    expect(screen.getByRole('radio', { name: 'One-way' })).toBeChecked();
    expect(
      screen.getByRole('slider', { name: 'Max driving per day' }),
    ).toHaveValue('9');
    expect(screen.getByLabelText('Combined miles per gallon')).toHaveValue(25);
    expect(screen.getByLabelText('Gas price per gallon')).toHaveValue(4.5);
    expect(screen.getByRole('status', { name: 'Travelers' })).toHaveTextContent(
      String(DEFAULT_PASSENGERS - 1),
    );
  });

  test('gas prices that come back after an outage fill the default car', async () => {
    renderPlan(
      stubApis({
        vehicles: {
          getFuelPrices: jest
            .fn()
            .mockRejectedValueOnce(new Error('503'))
            .mockResolvedValue(PRICES),
        },
      }),
      ['/parks', '/plan'],
    );
    await screen.findByText('36 mpg');
    expect(screen.getByLabelText('Gas price per gallon')).toHaveDisplayValue(
      '',
    );

    await leaveAndReturn();

    await waitFor(() =>
      expect(screen.getByLabelText('Gas price per gallon')).toHaveDisplayValue(
        '3.64',
      ),
    );
  });

  test('a kept Leave on date from an earlier day shows today', async () => {
    const KeepYesterday = () => {
      const { updatePlanForm } = useTripDraft();
      return (
        <button
          type='button'
          onClick={() => updatePlanForm({ startDate: inDays(-1) })}
        >
          Keep yesterday
        </button>
      );
    };
    render(
      <QueryClientProvider client={newQueryClient()}>
        <ApiProvider apis={stubApis()}>
          <TripDraftProvider initialSelections={SELECTIONS}>
            <MemoryRouter initialEntries={['/plan']}>
              <KeepYesterday />
              <Plan />
            </MemoryRouter>
          </TripDraftProvider>
        </ApiProvider>
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Keep yesterday' }));

    expect(screen.getByLabelText('Leave on')).toHaveValue(inDays(0));
  });
});

describe('trip name', () => {
  const renderPlanAs = async (name: string) => {
    const apis = stubApis();
    apis.trips.createTrip = jest.fn().mockResolvedValue('trip-9');
    renderPlan(apis);
    await screen.findByText('36 mpg');
    fireEvent.change(screen.getByLabelText('Trip name'), {
      target: { value: name },
    });
    await planRoute();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Use this plan' }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Create trip' }));
    return apis;
  };

  test('the Trip name field holds 60 characters', async () => {
    renderPlan();
    expect(await screen.findByLabelText('Trip name')).toHaveAttribute(
      'maxlength',
      '60',
    );
  });

  test('saving a plan named "Utah loop" sends name "Utah loop"', async () => {
    const apis = await renderPlanAs('  Utah loop ');
    await waitFor(() =>
      expect(apis.trips.createTrip).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Utah loop' }),
      ),
    );
  });

  test('saving a plan with a blank name sends no name', async () => {
    const apis = await renderPlanAs('   ');
    await waitFor(() => expect(apis.trips.createTrip).toHaveBeenCalled());
    expect(apis.trips.createTrip).toHaveBeenCalledWith(
      expect.not.objectContaining({ name: expect.anything() }),
    );
  });
});

describe('trip draft plan', () => {
  test('changing the selections after planning discards the planned route', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <TripDraftProvider>{children}</TripDraftProvider>
    );
    const { result } = renderHook(() => useTripDraft(), { wrapper });

    act(() => result.current.applyPlan(SELECTIONS, tripRoute(2)));
    expect(result.current.plannedRoute).not.toBeNull();

    act(() => result.current.removeParkSelection('zion'));
    expect(result.current.plannedRoute).toBeNull();
  });
});

describe('editing a saved trip', () => {
  const MOAB: Place = {
    placeId: 'moab-id',
    label: 'Moab, UT',
    lat: 38.57,
    lon: -109.55,
  };
  const ONE_WAY: StoredRoute = {
    startPlaceId: DENVER.placeId,
    endPlaceId: MOAB.placeId,
    roundTrip: false,
    maxDriveHours: 8,
    days: [{ date: '2026-12-07', parkIds: ['yose'] }],
  };
  const savedTrip: Trip = {
    tripId: 'trip-1',
    isOwner: true,
    tripDetails: [
      {
        date: '2026-12-07',
        parkDetails: [
          {
            parkId: 'yose',
            parkName: 'Yosemite',
            state: 'CA',
            npsLink: '',
            directions: '',
          },
        ],
        forecastDetails: [],
      },
    ],
    route: ONE_WAY,
    createdAt: '',
    updatedAt: '',
  };
  const placesById: Record<string, Place> = {
    [DENVER.placeId]: DENVER,
    [MOAB.placeId]: MOAB,
  };

  const SavedTripPage = ({ liveRoute }: { liveRoute?: TripRoute }) => {
    const { startEditing, routeForSave } = useTripDraft();
    const navigate = useNavigate();
    return (
      <>
        <button
          type='button'
          onClick={() => {
            startEditing(savedTrip, liveRoute);
            navigate('/plan');
          }}
        >
          Edit trip
        </button>
        {routeForSave &&
          `saves ${routeForSave.startPlaceId} to ${routeForSave.endPlaceId}`}
      </>
    );
  };

  const editSavedTrip = (apis: Apis, liveRoute?: TripRoute) => {
    render(
      <QueryClientProvider client={newQueryClient()}>
        <ApiProvider apis={apis}>
          <TripDraftProvider>
            <MemoryRouter initialEntries={['/trips/trip-1']}>
              <Routes>
                <Route
                  path='/trips/trip-1'
                  element={<SavedTripPage liveRoute={liveRoute} />}
                />
                <Route
                  path='/plan'
                  element={<Plan />}
                />
              </Routes>
            </MemoryRouter>
          </TripDraftProvider>
        </ApiProvider>
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit trip' }));
  };

  const lookUpPlacesById = () =>
    stubApis({
      plan: {
        resolvePlace: jest.fn((placeId: string) =>
          Promise.resolve(placesById[placeId]),
        ),
      },
    });

  test('a one-way trip opens with its saved start, end and drive limit, and leaving keeps them', async () => {
    const apis = lookUpPlacesById();
    editSavedTrip(apis);

    await waitFor(() =>
      expect(screen.getByLabelText('Start')).toHaveValue(DENVER.label),
    );
    await waitFor(() =>
      expect(screen.getByLabelText('End')).toHaveValue(MOAB.label),
    );
    expect(screen.getByRole('radio', { name: 'One-way' })).toBeChecked();
    expect(screen.getByLabelText('Max driving per day')).toHaveValue('8');
    expect(apis.plan.resolvePlace).toHaveBeenCalledWith(DENVER.placeId);
    expect(apis.plan.resolvePlace).toHaveBeenCalledWith(MOAB.placeId);

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Plan my route' }),
      ).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Plan my route' }));
    await waitFor(() =>
      expect(apis.plan.plan).toHaveBeenCalledWith(
        expect.objectContaining({
          start: DENVER,
          end: MOAB,
          roundTrip: false,
          maxDriveHours: 8,
        }),
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(
      await screen.findByText(`saves ${DENVER.placeId} to ${MOAB.placeId}`),
    ).toBeInTheDocument();
  });

  test('editing the trip again shows its saved settings, not the last changes', async () => {
    editSavedTrip(lookUpPlacesById());
    await waitFor(() =>
      expect(screen.getByLabelText('Start')).toHaveValue(DENVER.label),
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Round trip' }));
    fireEvent.change(
      screen.getByRole('slider', { name: 'Max driving per day' }),
      { target: { value: '3' } },
    );

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Edit trip' }));

    expect(await screen.findByRole('radio', { name: 'One-way' })).toBeChecked();
    expect(
      screen.getByRole('slider', { name: 'Max driving per day' }),
    ).toHaveValue('8');
  });

  test('a trip opened with its live route shows the start without a place lookup', async () => {
    const apis = lookUpPlacesById();
    editSavedTrip(apis, tripRoute(1));

    expect(await screen.findByLabelText('Start')).toHaveValue(DENVER.label);
    expect(screen.getByRole('radio', { name: 'Round trip' })).toBeChecked();
    expect(apis.plan.resolvePlace).not.toHaveBeenCalled();
  });

  test('a failed place lookup leaves the start empty and says to pick it again', async () => {
    editSavedTrip(
      stubApis({
        plan: { resolvePlace: jest.fn().mockRejectedValue(new Error('503')) },
      }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't load this trip's start or end. Pick it again.",
    );
    expect(screen.getByLabelText('Start')).toHaveValue('');
  });
});
