import {
  act,
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClientProvider, onlineManager } from '@tanstack/react-query';
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router';
import Explore from '../src/pages/Explore';
import Plan from '../src/pages/Plan';
import { ApiProvider, type Apis } from '../src/api/ApiProvider';
import {
  TripDraftProvider,
  useTripDraft,
} from '../src/contexts/TripDraftContext';
import type { ParkSelection, TripRoute, VehicleSettings } from '../src/types';
import { NO_PARK_FILTERS } from '../src/lib/parkFilters';
import { mockParks } from '../__mocks__/mockParks';
import { freezeClockAt } from './support/freezeClockAt';
import { newQueryClient, stubApis } from './support/stubApis';
import type { Park, ParkPin } from '../src/types';

jest.mock('../src/lib/sessionToken', () => ({
  newSessionToken: jest.fn(() => 't1'),
}));

jest.mock('../src/components/TripMap', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('../src/components/ParksMap', () => {
  const { createElement } = jest.requireActual('react');
  return {
    __esModule: true,
    default: ({
      pins,
      selectedIds,
      onToggle,
    }: {
      pins: ParkPin[];
      selectedIds: string[];
      onToggle: (parkId: string) => void;
    }) =>
      createElement(
        'div',
        {
          'data-testid': 'parks-map',
          'data-pins': pins.map((pin) => pin.parkId).join(','),
          'data-selected': selectedIds.join(','),
        },
        pins.map((pin) =>
          createElement(
            'button',
            { key: pin.parkId, onClick: () => onToggle(pin.parkId) },
            `toggle ${pin.name}`,
          ),
        ),
      ),
  };
});

const PINS: ParkPin[] = [
  { parkId: 'arches', name: 'Arches', lat: 38.7, lon: -109.6 },
  { parkId: 'zion', name: 'Zion', lat: 37.3, lon: -113 },
  { parkId: 'bryce', name: 'Bryce Canyon', lat: 37.6, lon: -112.2 },
];

const savedPark = (parkId: string, name: string, latitude?: number) => ({
  ...mockParks[0],
  parkId,
  name,
  geolocation:
    latitude === undefined ? undefined : { latitude, longitude: -112 },
});
const ZION = savedPark('zion', 'Zion', 37.3);
const GRAND_CANYON = savedPark('grca', 'Grand Canyon', 36.1);
const NO_COORDINATES = savedPark('office', 'Visitor Office');

const VISIT_DATE = '2025-03-10';

const fiveSelections: ParkSelection[] = Array.from({ length: 5 }, (_, i) => ({
  parkId: `park-${i}`,
  visitDate: VISIT_DATE,
}));

const TripPage = () => {
  const { tripId } = useParams();
  const { parkSelections } = useTripDraft();
  return (
    <div>
      trip {tripId} with {parkSelections.length} selections
    </div>
  );
};

const route: TripRoute = {
  start: {
    placeId: 'denver-id',
    label: 'Denver, CO',
    lat: 39.74,
    lon: -104.99,
  },
  end: { placeId: 'denver-id', label: 'Denver, CO', lat: 39.74, lon: -104.99 },
  roundTrip: true,
  maxDriveHours: 6,
  days: [
    {
      date: VISIT_DATE,
      parkIds: fiveSelections.map(({ parkId }) => parkId),
      driveMinutes: 300,
      distanceMiles: 250,
      longDrive: false,
    },
  ],
  geometry: [],
};
const vehicle: VehicleSettings = {
  vehicleId: 48904,
  label: '2025 Toyota Sienna 2WD',
  mpg: 36,
  fuelType: 'Regular Gasoline',
  passengers: 7,
  pricePerGallon: 3.64,
};

const LocationProbe = () => {
  const { search } = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <output data-testid='search'>{search}</output>
      <button onClick={() => navigate(-1)}>back</button>
    </>
  );
};

const SeedPlan = () => {
  const { applyPlan, setVehicle } = useTripDraft();
  return (
    <button
      onClick={() => {
        applyPlan(fiveSelections, route);
        setVehicle(vehicle);
      }}
    >
      seed plan
    </button>
  );
};

const renderExplorePage = ({
  apis: { createTrip, listFavorites, ...parks },
  initialSelections = [],
  initialVisitDate = new Date().toLocaleDateString('en-CA'),
  path = '/',
}: {
  apis: Partial<{
    getParks: Apis['parks']['getParks'];
    getParksByIds: Apis['parks']['getParksByIds'];
    getPins: Apis['parks']['getPins'];
    createTrip: Apis['trips']['createTrip'];
    listFavorites: Apis['favorites']['list'];
  }>;
  initialSelections?: ParkSelection[];
  initialVisitDate?: string | null;
  path?: string;
}) =>
  render(
    <QueryClientProvider client={newQueryClient()}>
      <ApiProvider
        apis={stubApis({
          parks: {
            getParks: jest
              .fn()
              .mockResolvedValue({ parks: mockParks, pageCount: 3 }),
            getPins: jest.fn().mockResolvedValue(PINS),
            ...parks,
          },
          trips: createTrip ? { createTrip } : {},
          favorites: listFavorites ? { list: listFavorites } : {},
        })}
      >
        <TripDraftProvider
          initialSelections={initialSelections}
          initialVisitDate={initialVisitDate}
        >
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route
                path='/'
                element={<Explore />}
              />
              <Route
                path='/plan'
                element={<Plan />}
              />
              <Route
                path='/trips/:tripId'
                element={<TripPage />}
              />
            </Routes>
            <SeedPlan />
            <LocationProbe />
          </MemoryRouter>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );

describe('Explore Page Integration', () => {
  let originalConsoleError: typeof console.error;

  beforeAll(() => {
    originalConsoleError = console.error;
    console.error = jest.fn();
  });

  afterAll(() => {
    console.error = originalConsoleError;
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => jest.useRealTimers());

  afterEach(() => onlineManager.setOnline(true));

  test('Back closes the park sheet and stays on the same page', async () => {
    renderExplorePage({ apis: {}, path: '/?page=2' });

    fireEvent.click(
      (await screen.findAllByRole('button', { name: / details$/ }))[0],
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByTestId('search')).toHaveTextContent('page=2&park=');

    fireEvent.click(screen.getByRole('button', { name: 'back' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('search')).toHaveTextContent(/^\?page=2$/);
    expect(
      screen.getByRole('heading', { name: 'Where to, Ana?' }),
    ).toBeInTheDocument();
  });

  test('a park=<id> link opens the sheet for a park that is not on the page', async () => {
    const getParksByIds = jest
      .fn()
      .mockResolvedValue([
        { parkId: 'far', name: 'Far Park', activities: [], topics: [] },
      ]);
    renderExplorePage({ apis: { getParksByIds }, path: '/?park=far' });

    expect(
      await screen.findByRole('dialog', { name: 'Far Park' }),
    ).toBeInTheDocument();
    expect(getParksByIds).toHaveBeenCalledWith(['far']);
  });

  test('renders parks and handles selection successfully', async () => {
    renderExplorePage({ apis: {} });

    await screen.findByRole('heading', { name: 'Where to, Ana?' });
    expect(
      screen.queryByText('Plan your next road trip'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Your trip' }),
    ).not.toBeInTheDocument();

    const addButtons = await screen.findAllByRole('button', {
      name: /^Add .* to trip$/,
    });
    fireEvent.click(addButtons[0]);

    expect(screen.getByText('1 park picked')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /^Remove .* from trip$/ }),
    ).toBeInTheDocument();
  });

  test('park cards list every state a park spans, not its address state', async () => {
    const trail = {
      ...mockParks[0],
      parkId: 'p-butterfield',
      name: 'Butterfield Trail',
      city: 'Santa Fe',
      state: 'NM',
      states: ['MO', 'AR', 'OK', 'TX', 'NM', 'AZ', 'CA'],
    };
    const memorial = {
      ...mockParks[0],
      parkId: 'p-arlington',
      name: 'Arlington House',
      city: 'McLean',
      state: 'VA',
      states: ['DC'],
    };
    const lakeshore = {
      ...mockParks[0],
      parkId: 'p-apostle',
      name: 'Apostle Islands',
      city: 'Bayfield',
      state: 'WI',
      states: ['WI'],
    };
    const unsynced = {
      ...mockParks[0],
      parkId: 'p-unsynced',
      name: 'Unsynced Park',
      state: 'OH',
      states: undefined,
    };
    const getParks = jest.fn().mockResolvedValue({
      parks: [trail, memorial, lakeshore, unsynced],
      pageCount: 1,
    });

    renderExplorePage({ apis: { getParks }, path: '/?state=CA' });

    expect(
      await screen.findByText('MO, AR, OK, TX, NM, AZ, CA'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Santa Fe, NM')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Arlington House DC details' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Apostle Islands WI details' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Unsynced Park OH details' }),
    ).toBeInTheDocument();
  });

  test.each([
    ['Santa Fe', 'NM', ['MO', 'NM', 'CA'], 'MO, NM, CA'],
    ['McLean', 'VA', ['DC'], 'DC'],
    ['Bayfield', 'WI', ['WI'], 'Bayfield, WI'],
  ])(
    'the featured card in %s, %s spanning %j reads "%s"',
    async (city, state, states, subtitle) => {
      const getParks = jest.fn().mockResolvedValue({
        parks: [{ ...mockParks[0], city, state, states }],
        pageCount: 1,
      });

      renderExplorePage({ apis: { getParks } });

      expect(await screen.findByText(subtitle)).toBeInTheDocument();
    },
  );

  test('shows a labelled skeleton, not text, while parks load', async () => {
    const getParks = jest.fn(() => new Promise<never>(() => {}));
    renderExplorePage({ apis: { getParks } });

    expect(
      await screen.findByRole('status', { name: 'Loading parks' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
  });

  test('displays error when park data fails to load', async () => {
    const getParks = jest.fn().mockRejectedValue(new Error('Network Error'));
    renderExplorePage({ apis: { getParks } });

    expect(await screen.findByText("Couldn't load parks")).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /to trip$/ }),
    ).not.toBeInTheDocument();
  });

  test('creates trip, clears the draft and navigates when "Create Trip" is clicked', async () => {
    const createTrip = jest.fn().mockResolvedValue('new-trip-123');
    renderExplorePage({
      apis: { createTrip },
      initialSelections: fiveSelections,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Create trip' }));

    expect(
      await screen.findByText('trip new-trip-123 with 0 selections'),
    ).toBeInTheDocument();
    expect(createTrip).toHaveBeenCalledWith({
      parkSelections: fiveSelections,
    });
  });

  test('"Plan trip" is enabled at one selected park and opens the planner', async () => {
    renderExplorePage({
      apis: {},
      initialSelections: fiveSelections.slice(0, 1),
    });

    fireEvent.click(screen.getByRole('button', { name: 'Plan trip' }));

    expect(
      await screen.findByRole('heading', { name: 'Road trip' }),
    ).toBeInTheDocument();
  });

  test('creating a planned trip sends the route and vehicle', async () => {
    const createTrip = jest.fn().mockResolvedValue('new-trip-123');
    renderExplorePage({ apis: { createTrip } });

    fireEvent.click(screen.getByText('seed plan'));
    fireEvent.click(await screen.findByRole('button', { name: 'Create trip' }));

    await screen.findByText('trip new-trip-123 with 0 selections');
    expect(createTrip).toHaveBeenCalledWith({
      parkSelections: fiveSelections,
      route: {
        startPlaceId: 'denver-id',
        endPlaceId: 'denver-id',
        roundTrip: true,
        maxDriveHours: 6,
        days: [
          {
            date: VISIT_DATE,
            parkIds: fiveSelections.map(({ parkId }) => parkId),
          },
        ],
      },
      vehicle,
    });
  });

  test('shows error when creating trip fails', async () => {
    const createTrip = jest
      .fn()
      .mockRejectedValue(new Error('Failed to create trip'));
    renderExplorePage({
      apis: { createTrip },
      initialSelections: fiveSelections,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Create trip' }));

    expect(
      await screen.findByText("Couldn't create the trip."),
    ).toBeInTheDocument();
    expect(console.error).toHaveBeenCalledWith(
      'Error saving trip:',
      'Failed to create trip',
    );
    expect(screen.getByText('5 parks picked')).toBeInTheDocument();
  });

  test('disables "Create Trip" button while the trip is saving', async () => {
    const createTrip = jest.fn().mockReturnValue(new Promise(() => {}));
    renderExplorePage({
      apis: { createTrip },
      initialSelections: fiveSelections,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Create trip' }));

    const savingButton = await waitFor(() =>
      screen.getByText('Packing the van'),
    );
    expect(savingButton).toBeDisabled();
  });

  test('shows the save error when the device is offline', async () => {
    onlineManager.setOnline(false);
    const createTrip = jest.fn().mockRejectedValue(new Error('Network Error'));
    renderExplorePage({
      apis: { createTrip },
      initialSelections: fiveSelections,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Create trip' }));

    expect(
      await screen.findByText("Couldn't create the trip."),
    ).toBeInTheDocument();
  });

  test('the map view renders ParksMap with the matching pins and selected ids, and List returns to /', async () => {
    renderExplorePage({
      apis: {},
      path: '/?view=map&state=OH',
      initialSelections: [
        { parkId: 'second', visitDate: VISIT_DATE },
        { parkId: 'first', visitDate: VISIT_DATE },
      ],
    });

    const map = await screen.findByTestId('parks-map');
    expect(map).toHaveAttribute('data-pins', 'arches,zion,bryce');
    expect(map).toHaveAttribute('data-selected', 'second,first');
    expect(
      screen.queryByRole('button', { name: /to trip$/ }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'List' }));

    expect(
      await screen.findByRole('button', { name: /^Add .* to trip$/ }),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('parks-map')).not.toBeInTheDocument();
  });

  test('the map adds and removes parks through the trip draft', async () => {
    renderExplorePage({ apis: {}, path: '/?view=map' });
    const toggle = await screen.findByText(`toggle ${PINS[0].name}`);

    const map = screen.getByTestId('parks-map');

    fireEvent.click(toggle);
    expect(map).toHaveAttribute('data-selected', PINS[0].parkId);

    fireEvent.click(toggle);
    expect(map).toHaveAttribute('data-selected', '');
  });

  test('the map asks for a visit date before it adds, and the tray shows there', async () => {
    freezeClockAt(new Date(2026, 5, 13, 12));
    renderExplorePage({ apis: {}, path: '/?view=map', initialVisitDate: null });

    fireEvent.click(await screen.findByText(`toggle ${PINS[0].name}`));
    fireEvent.change(screen.getByLabelText('Visit date'), {
      target: { value: '2026-06-14' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    expect(screen.getByTestId('parks-map')).toHaveAttribute(
      'data-selected',
      PINS[0].parkId,
    );
    expect(screen.getByText(/Adding for Sun 14 Jun/)).toBeInTheDocument();
  });

  test('one visit date, set from the date sheet, the tray and Plan', async () => {
    freezeClockAt(new Date(2026, 5, 13, 12));
    const getParks = jest.fn().mockResolvedValue({
      parks: [mockParks[0], { ...mockParks[0], parkId: 'zion', name: 'Zion' }],
      pageCount: 1,
    });
    const createTrip = jest.fn().mockResolvedValue('new-trip-1');
    renderExplorePage({
      apis: { getParks, createTrip },
      initialSelections: [{ parkId: 'arches', visitDate: '2026-06-12' }],
      initialVisitDate: null,
    });
    const addButtons = () =>
      screen.findAllByRole('button', { name: /^Add .* to trip$/ });
    const typeDate = (value: string) =>
      fireEvent.change(screen.getByLabelText('Visit date'), {
        target: { value },
      });
    const sheet = () =>
      screen.getByRole('dialog', { name: 'When are you going?' });
    const press = (
      name: string,
      scope: Pick<typeof screen, 'getByRole'> = screen,
    ) => fireEvent.click(scope.getByRole('button', { name }));

    expect(screen.getByText(/No date yet/)).toBeInTheDocument();
    press('Set');
    expect(
      within(sheet()).getByRole('button', { name: 'Done' }),
    ).toBeDisabled();
    press('Cancel', within(sheet()));
    expect(screen.getByText(/No date yet/)).toBeInTheDocument();

    fireEvent.click((await addButtons())[0]);
    press('Cancel', within(sheet()));
    expect(screen.getByText('1 park picked')).toBeInTheDocument();

    press('Set');
    typeDate('2026-06-14');
    press('Done', within(sheet()));
    expect(screen.getByText(/Adding for Sun 14 Jun/)).toBeInTheDocument();

    press('1 park picked');
    press('Remove arches');
    expect(screen.queryByText(/parks? picked/)).not.toBeInTheDocument();
    expect(screen.getByText(/Adding for Sun 14 Jun/)).toBeInTheDocument();

    fireEvent.click((await addButtons())[0]);
    expect(screen.getByText('1 park picked')).toBeInTheDocument();

    press('Change');
    typeDate('2026-06-16');
    press('Cancel', within(sheet()));
    expect(screen.getByText(/Adding for Sun 14 Jun/)).toBeInTheDocument();

    press('Change');
    typeDate('2026-07-30');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Visit date must be within the next 7 days',
    );
    press('Cancel', within(sheet()));
    expect(screen.getByText(/Adding for Sun 14 Jun/)).toBeInTheDocument();

    press('Change');
    typeDate('2026-06-15');
    press('Done', within(sheet()));
    fireEvent.click((await addButtons())[0]);
    expect(screen.getByText('2 parks picked')).toBeInTheDocument();

    press('Plan trip');
    const leaveOn = await screen.findByLabelText('Leave on');
    expect(leaveOn).toHaveValue('2026-06-15');
    fireEvent.change(leaveOn, { target: { value: '2026-06-16' } });
    press('Back');
    expect(
      await screen.findByText(/Adding for Tue 16 Jun/),
    ).toBeInTheDocument();

    press('Create trip');
    await waitFor(() =>
      expect(createTrip).toHaveBeenCalledWith({
        parkSelections: [
          { parkId: mockParks[0].parkId, visitDate: '2026-06-14' },
          { parkId: 'zion', visitDate: '2026-06-15' },
        ],
      }),
    );
  });

  test('the tray shows the photos of picked parks, fetched by id', async () => {
    const getParksByIds = jest.fn().mockResolvedValue(mockParks);
    renderExplorePage({
      apis: { getParksByIds },
      initialSelections: [
        { parkId: mockParks[0].parkId, visitDate: VISIT_DATE },
      ],
    });

    const tray = screen.getByRole('region', { name: 'Your trip' });
    await waitFor(() =>
      expect(tray.querySelector('img')).toHaveAttribute(
        'src',
        `${mockParks[0].image}?width=96`,
      ),
    );
    expect(tray.querySelector('img')).toHaveAttribute('alt', mockParks[0].name);
    expect(getParksByIds).toHaveBeenCalledWith([mockParks[0].parkId]);
  });

  test('the search box says it searches national parks', async () => {
    renderExplorePage({ apis: {} });
    await screen.findAllByRole('button', { name: /^Add .* to trip$/ });

    expect(screen.getByPlaceholderText('Search national parks')).toBeVisible();
  });

  test('search asks the server for matches and shows what it returns', async () => {
    const getParks = jest.fn(({ q }: { q?: string }) =>
      Promise.resolve({ parks: q === 'zzz' ? [] : mockParks, pageCount: 1 }),
    );
    renderExplorePage({ apis: { getParks } });
    await screen.findAllByRole('button', { name: /^Add .* to trip$/ });

    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'zzz' },
    });
    expect(
      await screen.findByText('No parks match that search.'),
    ).toBeVisible();
    expect(
      screen.queryByRole('navigation', { name: 'Pages' }),
    ).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'dayton' },
    });
    expect(
      await screen.findAllByRole('button', { name: /^Add .* to trip$/ }),
    ).toHaveLength(1);
  });

  describe('typing', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    test('typing on page 3 asks for nothing until the search settles, then for page 1 of it', async () => {
      const getParks = jest
        .fn()
        .mockResolvedValue({ parks: mockParks, pageCount: 3 });
      renderExplorePage({ apis: { getParks }, path: '/?state=OH&page=3' });
      await act(() => jest.advanceTimersByTimeAsync(0));
      getParks.mockClear();

      fireEvent.change(screen.getByRole('searchbox'), {
        target: { value: 'zion' },
      });
      await act(() => jest.advanceTimersByTimeAsync(249));
      expect(getParks).not.toHaveBeenCalled();

      await act(() => jest.advanceTimersByTimeAsync(1));
      expect(getParks).toHaveBeenCalledTimes(1);
      expect(getParks).toHaveBeenCalledWith({
        ...NO_PARK_FILTERS,
        page: 1,
        state: ['OH'],
        q: 'zion',
        sort: 'name',
      });
    });

    test('asks for "yose" once, 250 ms after the last key, not once per key', async () => {
      const getParks = jest
        .fn()
        .mockResolvedValue({ parks: mockParks, pageCount: 1 });
      renderExplorePage({ apis: { getParks } });
      await act(() => jest.advanceTimersByTimeAsync(0));
      getParks.mockClear();

      const box = screen.getByRole('searchbox');
      for (const value of ['y', 'yo', 'yos', 'yose']) {
        fireEvent.change(box, { target: { value } });
        await act(() => jest.advanceTimersByTimeAsync(100));
      }
      expect(getParks).not.toHaveBeenCalled();

      await act(() => jest.advanceTimersByTimeAsync(150));
      expect(getParks).toHaveBeenCalledTimes(1);
      expect(getParks).toHaveBeenCalledWith({
        ...NO_PARK_FILTERS,
        page: 1,
        q: 'yose',
        sort: 'name',
      });
    });
  });

  test('does not say nothing matches while the next search is still loading', async () => {
    const getParks = jest.fn(({ q }: { q?: string }) =>
      q === 'dayton'
        ? new Promise<never>(() => {})
        : Promise.resolve({ parks: [], pageCount: 0 }),
    );
    renderExplorePage({ apis: { getParks } });
    fireEvent.change(await screen.findByRole('searchbox'), {
      target: { value: 'zzz' },
    });
    expect(
      await screen.findByText('No parks match that search.'),
    ).toBeVisible();

    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'dayton' },
    });

    await waitFor(() =>
      expect(getParks).toHaveBeenCalledWith(
        expect.objectContaining({ q: 'dayton' }),
      ),
    );
    expect(
      screen.queryByText('No parks match that search.'),
    ).not.toBeInTheDocument();
  });

  test('a new search goes back to the first page', async () => {
    renderExplorePage({ apis: {}, path: '/?state=OH&page=3' });
    await screen.findAllByRole('button', { name: /^Add .* to trip$/ });

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'a' } });

    expect(screen.getByTestId('search')).toHaveTextContent('?state=OH&q=a');
  });

  test('the map draws a pin for every park matching the state and search', async () => {
    const getPins = jest.fn().mockResolvedValue(PINS);
    renderExplorePage({
      apis: { getPins },
      path: '/?view=map&state=UT&q=zion',
    });

    expect(await screen.findByTestId('parks-map')).toHaveAttribute(
      'data-pins',
      'arches,zion,bryce',
    );
    expect(getPins).toHaveBeenCalledWith({
      ...NO_PARK_FILTERS,
      state: ['UT'],
      q: 'zion',
    });
  });

  test('the map has no page control', async () => {
    renderExplorePage({ apis: {}, path: '/?view=map' });
    await screen.findByTestId('parks-map');

    expect(screen.queryByText(/^Page \d/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next page' })).toBeNull();
  });

  test('the map search narrows the pins through the server', async () => {
    const getPins = jest.fn(({ q }: { q?: string }) =>
      Promise.resolve(q ? PINS.slice(0, 1) : PINS),
    );
    renderExplorePage({ apis: { getPins }, path: '/?view=map' });
    await screen.findByTestId('parks-map');

    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'arch' },
    });

    await waitFor(() =>
      expect(screen.getByTestId('parks-map')).toHaveAttribute(
        'data-pins',
        'arches',
      ),
    );
    expect(getPins).toHaveBeenLastCalledWith({
      ...NO_PARK_FILTERS,
      q: 'arch',
    });
  });

  test('the map says so when the pins fail to load', async () => {
    renderExplorePage({
      apis: { getPins: jest.fn().mockRejectedValue(new Error('down')) },
      path: '/?view=map',
    });

    expect(await screen.findByText("Couldn't load parks")).toBeVisible();
  });

  test('the filters sheet is drawn straight under the body, above the tab bar', async () => {
    renderExplorePage({ apis: {}, path: '/?view=map' });
    await screen.findByTestId('parks-map');
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    const dialog = screen.getByRole('dialog', { name: 'Filters' });
    expect(dialog.parentElement?.parentElement).toBe(document.body);
  });

  test('typing in search replaces the history entry instead of adding one per key', async () => {
    renderExplorePage({ apis: {}, path: '/?state=OH' });
    await screen.findAllByRole('button', { name: /^Add .* to trip$/ });
    const box = screen.getByRole('searchbox');
    fireEvent.change(box, { target: { value: 'd' } });
    fireEvent.change(box, { target: { value: 'da' } });
    expect(screen.getByTestId('search')).toHaveTextContent('?state=OH&q=da');
    fireEvent.click(screen.getByRole('button', { name: 'back' }));
    expect(screen.getByTestId('search')).toHaveTextContent('?state=OH&q=da');
  });

  test('a page past the last one is replaced with the last page', async () => {
    const getParks = jest.fn(({ page }: { page: number }) =>
      Promise.resolve({
        parks: page === 1 ? mockParks.slice(0, 1) : [],
        pageCount: 1,
      }),
    );
    renderExplorePage({ apis: { getParks }, path: '/?q=yellow&page=5' });

    await waitFor(() =>
      expect(screen.getByTestId('search')).toHaveTextContent('?q=yellow'),
    );
    expect(
      await screen.findAllByRole('button', { name: /^Add .* to trip$/ }),
    ).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'back' }));
    expect(screen.getByTestId('search')).not.toHaveTextContent('page=5');
  });

  test('an empty page without a search says no parks were found', async () => {
    renderExplorePage({
      apis: {
        getParks: jest.fn().mockResolvedValue({ parks: [], pageCount: 0 }),
      },
    });
    expect(
      await screen.findByText('No parks match these filters.'),
    ).toBeVisible();
    expect(
      screen.queryByText('No parks match that search.'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('navigation', { name: 'Pages' }),
    ).not.toBeInTheDocument();
  });

  test('sort asks the server for page 1 in that order and shows the parks as sent', async () => {
    const withActivities = (name: string, count: number): Park => ({
      ...mockParks[0],
      parkId: name,
      name,
      activities: Array.from({ length: count }, (_, i) => `activity ${i}`),
    });
    const getParks = jest.fn(async ({ sort }: { sort: string }) => ({
      parks:
        sort === 'activities'
          ? [withActivities('Bryce', 1), withActivities('Zion', 9)]
          : [withActivities('Arches', 2), withActivities('Bryce', 1)],
      pageCount: 3,
    }));
    renderExplorePage({ apis: { getParks }, path: '/?page=2' });
    const order = () =>
      screen
        .getAllByRole('button', { name: / details$/ })
        .map((button) => button.getAttribute('aria-label'));

    await screen.findByRole('button', { name: 'Arches details' });
    expect(getParks).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2, sort: 'name' }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    fireEvent.change(screen.getByLabelText(/^Sort by/), {
      target: { value: 'activities' },
    });

    await screen.findByRole('button', { name: 'Bryce details' });
    expect(getParks).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, sort: 'activities' }),
    );
    expect(order()).toEqual(['Bryce details', 'Zion OH details']);

    fireEvent.change(screen.getByLabelText(/^Sort by/), {
      target: { value: 'name' },
    });

    await screen.findByRole('button', { name: 'Arches details' });
    expect(getParks).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, sort: 'name' }),
    );
  });
  test('Saved keeps its place across List and Map and draws the saved parks as pins with no pins request', async () => {
    const getPins = jest.fn().mockResolvedValue(PINS);
    renderExplorePage({
      apis: {
        getPins,
        listFavorites: jest.fn().mockResolvedValue(['zion', 'office']),
        getParksByIds: jest.fn().mockResolvedValue([ZION, NO_COORDINATES]),
      },
      path: '/?state=UT&q=zion&sort=activities&page=2',
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Saved' }));
    fireEvent.click(screen.getByRole('button', { name: 'Map' }));

    expect(await screen.findByTestId('parks-map')).toHaveAttribute(
      'data-pins',
      'zion',
    );
    expect(screen.getByTestId('search')).toHaveTextContent(
      '?sort=activities&saved=1',
    );
    expect(getPins).not.toHaveBeenCalled();
  });

  const ignoresStaleFilters = async (path: string) => {
    const getParks = jest.fn();
    const getPins = jest.fn();
    const getParksByIds = jest.fn().mockResolvedValue([ZION, GRAND_CANYON]);
    renderExplorePage({
      apis: {
        getParks,
        getPins,
        getParksByIds,
        listFavorites: jest.fn().mockResolvedValue(['zion', 'grca']),
      },
      path: `${path}${path.includes('?') ? '&' : '?'}saved=1&state=UT&q=x`,
    });

    if (path === '/?view=map')
      expect(await screen.findByTestId('parks-map')).toHaveAttribute(
        'data-pins',
        'zion,grca',
      );
    else {
      expect(
        await screen.findByRole('button', { name: /Zion.* details$/ }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /Grand Canyon.* details$/ }),
      ).toBeInTheDocument();
    }
    expect(getParks).not.toHaveBeenCalled();
    expect(getPins).not.toHaveBeenCalled();
    expect(getParksByIds).toHaveBeenCalledWith(['zion', 'grca']);
  };

  const explainsFailureThenEmpty = async (path: string) => {
    const listFavorites = jest
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue([]);
    renderExplorePage({
      apis: { listFavorites },
      path: `${path}${path.includes('?') ? '&' : '?'}saved=1`,
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't load your saved parks",
    );

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText(/Nothing saved yet\./)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore parks' })).toHaveAttribute(
      'href',
      '/',
    );
  };

  test.each([
    ['list ignores stale filters', '/', ignoresStaleFilters],
    ['map ignores stale filters', '/?view=map', ignoresStaleFilters],
    ['list fails with Retry, then reads empty', '/', explainsFailureThenEmpty],
    [
      'map fails with Retry, then reads empty',
      '/?view=map',
      explainsFailureThenEmpty,
    ],
  ])('Saved fails closed: the %s', async (_name, path, scenario) => {
    await scenario(path);
  });
});
