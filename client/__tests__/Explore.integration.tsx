import type { ComponentProps } from 'react';
import {
  act,
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { mockAllIsIntersecting } from 'react-intersection-observer/test-utils';
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router';
import Explore from '../src/pages/Explore';
import { PARKS_PAGE_SIZE } from '../src/api/ParksApi';
import { AUTO_LOAD_PAGES } from '../src/components/LoadMoreParks';
import { ApiProvider, type Apis } from '../src/api/ApiProvider';
import { NearMeProvider } from '../src/contexts/NearMeContext';
import { TripDraftProvider } from '../src/contexts/TripDraftContext';
import { NO_PARK_FILTERS } from '../src/lib/parkFilters';
import { mockParks } from '../__mocks__/mockParks';
import { newQueryClient, stubApis } from './support/stubApis';
import type { Park, ParkPin } from '../src/types';

jest.mock('../src/lib/sessionToken', () => ({
  newSessionToken: jest.fn(() => 't1'),
}));

jest.mock('../src/components/TripMap', () => ({
  __esModule: true,
  default: () => null,
}));

const mockMapRendered = jest.fn();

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
    }) => {
      mockMapRendered();
      return createElement(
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
      );
    },
  };
});

const PINS: ParkPin[] = [
  { parkId: 'arches', name: 'Arches', lat: 38.7, lon: -109.6 },
  { parkId: 'zion', name: 'Zion', lat: 37.3, lon: -113 },
  { parkId: 'bryce', name: 'Bryce Canyon', lat: 37.6, lon: -112.2 },
];

const fiveParkIds = Array.from({ length: 5 }, (_, i) => `park-${i}`);

const expectSearchCat = (heading: HTMLElement) => {
  expect(heading).toBeVisible();
  expect(
    heading.parentElement?.querySelector('[data-cat="search"]'),
  ).toBeInTheDocument();
};

const TripPage = () => {
  const { tripId } = useParams();
  return <div>trip {tripId} opened</div>;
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

type Geolocator = ComponentProps<typeof NearMeProvider>['geolocation'];

const NEVER_ASKED: Geolocator = { getCurrentPosition: jest.fn() };

const renderExplorePage = ({
  apis: { createTrip, ...parks },
  initialPicks = [],
  path = '/',
  geolocation = NEVER_ASKED,
}: {
  apis: Partial<{
    getParks: Apis['parks']['getParks'];
    getParksByIds: Apis['parks']['getParksByIds'];
    getPins: Apis['parks']['getPins'];
    createTrip: Apis['trips']['createTrip'];
  }>;
  initialPicks?: string[];
  path?: string;
  geolocation?: Geolocator;
}) =>
  render(
    <QueryClientProvider client={newQueryClient()}>
      <ApiProvider
        apis={stubApis({
          parks: {
            getParks: jest
              .fn()
              .mockResolvedValue({ parks: mockParks, pageCount: 3, total: 36 }),
            getPins: jest.fn().mockResolvedValue(PINS),
            ...parks,
          },
          trips: createTrip ? { createTrip } : {},
        })}
      >
        <TripDraftProvider initialPicks={initialPicks}>
          <NearMeProvider geolocation={geolocation}>
            <MemoryRouter initialEntries={[path]}>
              <Routes>
                <Route
                  path='/'
                  element={<Explore />}
                />
                <Route
                  path='/trips/:tripId/edit'
                  element={<TripPage />}
                />
              </Routes>
              <LocationProbe />
            </MemoryRouter>
          </NearMeProvider>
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

  afterEach(() => onlineManager.setOnline(true));

  test('Back closes the park sheet and keeps the filters', async () => {
    renderExplorePage({ apis: {}, path: '/?state=OH' });

    fireEvent.click(
      (await screen.findAllByRole('button', { name: / details$/ }))[0],
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByTestId('search')).toHaveTextContent('state=OH&park=');

    fireEvent.click(screen.getByRole('button', { name: 'back' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('search')).toHaveTextContent(/^\?state=OH$/);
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
      name: /^Add to trip: /,
    });
    fireEvent.click(addButtons[0]);

    expect(screen.getByText('1 park picked')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /^In trip: / }),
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
      total: 12,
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
    ['Bayfield', 'WI', ['WI'], 'WI'],
  ])(
    'a row in %s, %s spanning %j reads "%s"',
    async (city, state, states, subtitle) => {
      const getParks = jest.fn().mockResolvedValue({
        parks: [{ ...mockParks[0], city, state, states }],
        pageCount: 1,
        total: 12,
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
      screen.queryByRole('button', { name: /to trip/ }),
    ).not.toBeInTheDocument();
  });

  test('"Create trip" saves the picks without a date or route and opens the trip page', async () => {
    const createTrip = jest.fn().mockResolvedValue('new-trip-123');
    renderExplorePage({ apis: { createTrip }, initialPicks: fiveParkIds });

    fireEvent.click(screen.getByRole('button', { name: 'Create trip' }));

    await screen.findByText('trip new-trip-123 opened');
    expect(createTrip).toHaveBeenCalledTimes(1);
    expect(createTrip).toHaveBeenCalledWith({
      parkSelections: fiveParkIds.map((parkId) => ({ parkId })),
    });
  });

  test('"Create trip" is enabled at one picked park', () => {
    renderExplorePage({ apis: {}, initialPicks: fiveParkIds.slice(0, 1) });

    expect(screen.getByRole('button', { name: 'Create trip' })).toBeEnabled();
  });

  test('offline, "Create trip" is off and says why', () => {
    onlineManager.setOnline(false);
    renderExplorePage({ apis: {}, initialPicks: fiveParkIds });

    expect(screen.getByRole('button', { name: 'Create trip' })).toBeDisabled();
    expect(screen.getByText(/offline/i)).toBeInTheDocument();
  });

  test('keeps the picks and says so when the server refuses', async () => {
    const createTrip = jest
      .fn()
      .mockRejectedValue(new Error('Failed to create trip'));
    renderExplorePage({ apis: { createTrip }, initialPicks: fiveParkIds });

    fireEvent.click(screen.getByRole('button', { name: 'Create trip' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't create the trip. Try again.",
    );
    expect(screen.getByText('5 parks picked')).toBeInTheDocument();
  });

  test('disables "Create trip" while the trip is saving', async () => {
    const createTrip = jest.fn().mockReturnValue(new Promise(() => {}));
    renderExplorePage({ apis: { createTrip }, initialPicks: fiveParkIds });

    fireEvent.click(screen.getByRole('button', { name: 'Create trip' }));

    const savingButton = await waitFor(() =>
      screen.getByText('Packing the van'),
    );
    expect(savingButton).toBeDisabled();
  });

  test('the map view renders ParksMap with the matching pins and selected ids, and List returns to /', async () => {
    renderExplorePage({
      apis: {},
      path: '/?view=map&state=OH',
      initialPicks: ['second', 'first'],
    });

    const map = await screen.findByTestId('parks-map');
    expect(map).toHaveAttribute('data-pins', 'arches,zion,bryce');
    expect(map).toHaveAttribute('data-selected', 'second,first');
    expect(
      screen.queryByRole('button', { name: /to trip/ }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'List' }));

    expect(
      await screen.findByRole('button', { name: /^Add to trip: / }),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('parks-map')).not.toBeInTheDocument();
  });

  test('parks are compact rows with no Featured card or shelf', async () => {
    renderExplorePage({ apis: {} });

    const rows = await screen.findAllByRole('listitem');

    expect(rows).toHaveLength(mockParks.length);
    expect(screen.queryByRole('heading', { name: 'Featured' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'More parks' })).toBeNull();
    rows.forEach((row) => {
      expect(
        within(row).getByRole('button', { name: / details$/ }),
      ).toBeInTheDocument();
      expect(
        within(row).getByRole('button', { name: /^Add to trip: / }),
      ).toBeInTheDocument();
    });
  });

  test('Sort sits on the summary line with the park count, and not in the Filters sheet', async () => {
    renderExplorePage({ apis: {} });
    await screen.findAllByRole('listitem');

    const count = await screen.findByText('36 parks');
    expect(count.closest('div')).toContainElement(
      screen.getByLabelText('Sort by'),
    );
    expect(screen.queryByRole('group', { name: 'Quick filters' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    expect(
      within(screen.getByRole('dialog', { name: 'Filters' })).queryByLabelText(
        'Sort by',
      ),
    ).toBeNull();
  });

  test('Sort shows a sort icon beside its select', async () => {
    renderExplorePage({ apis: {} });
    await screen.findAllByRole('listitem');

    const sort = screen.getByLabelText('Sort by');
    expect(sort.parentElement?.querySelector('svg')).not.toBeNull();
  });

  test('Explore loads no map until Map is tapped, and List brings the rows back', async () => {
    const getPins = jest.fn().mockResolvedValue(PINS);
    renderExplorePage({ apis: { getPins } });
    await screen.findAllByRole('listitem');

    expect(mockMapRendered).not.toHaveBeenCalled();
    expect(getPins).not.toHaveBeenCalled();
    expect(screen.queryByTestId('parks-map')).toBeNull();
    expect(screen.queryByRole('button', { name: 'List' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Map' }));

    expect(await screen.findByTestId('parks-map')).toBeInTheDocument();
    expect(mockMapRendered).toHaveBeenCalled();
    expect(screen.getByTestId('search')).toHaveTextContent('view=map');
    expect(screen.queryByRole('button', { name: 'Map' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'List' }));

    expect(await screen.findAllByRole('listitem')).not.toHaveLength(0);
    expect(screen.queryByTestId('parks-map')).toBeNull();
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

  test('removing a pick from the tray list leaves the other picks', async () => {
    renderExplorePage({ apis: {}, initialPicks: ['arches', 'zion'] });

    fireEvent.click(screen.getByRole('button', { name: '2 parks picked' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove arches' }));

    expect(screen.getByText('1 park picked')).toBeInTheDocument();
  });

  test('the tray names the picked parks, fetched by id', async () => {
    const getParksByIds = jest.fn().mockResolvedValue(mockParks);
    renderExplorePage({
      apis: { getParksByIds },
      initialPicks: [mockParks[0].parkId],
    });

    const tray = screen.getByRole('region', { name: 'Your trip' });
    expect(
      await within(tray).findByText(mockParks[0].name!),
    ).toBeInTheDocument();
    expect(getParksByIds).toHaveBeenCalledWith([mockParks[0].parkId]);
  });

  test('the search box says it searches national parks', async () => {
    renderExplorePage({ apis: {} });
    await screen.findAllByRole('button', { name: /^Add to trip: / });

    expect(screen.getByPlaceholderText('Search national parks')).toBeVisible();
  });

  test('search asks the server for matches and shows what it returns', async () => {
    const getParks = jest.fn(({ q }: { q?: string }) =>
      Promise.resolve({
        parks: q === 'zzz' ? [] : mockParks,
        pageCount: 1,
        total: 12,
      }),
    );
    renderExplorePage({ apis: { getParks } });
    await screen.findAllByRole('button', { name: /^Add to trip: / });

    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'zzz' },
    });
    expectSearchCat(await screen.findByText('No parks match that search.'));

    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'dayton' },
    });
    expect(
      await screen.findAllByRole('button', { name: /^Add to trip: / }),
    ).toHaveLength(1);
  });

  describe('typing', () => {
    beforeEach(() => jest.useFakeTimers({ advanceTimers: false }));
    afterEach(() => jest.useFakeTimers());

    test('typing asks for nothing until the search settles, then for page 1 of it', async () => {
      const getParks = jest
        .fn()
        .mockResolvedValue({ parks: mockParks, pageCount: 3, total: 36 });
      renderExplorePage({ apis: { getParks }, path: '/?state=OH' });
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
        .mockResolvedValue({ parks: mockParks, pageCount: 1, total: 12 });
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
        : Promise.resolve({ parks: [], pageCount: 0, total: 0 }),
    );
    renderExplorePage({ apis: { getParks } });
    fireEvent.change(await screen.findByRole('searchbox'), {
      target: { value: 'zzz' },
    });
    expectSearchCat(await screen.findByText('No parks match that search.'));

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
    await screen.findAllByRole('button', { name: /^Add to trip: / });
    const box = screen.getByRole('searchbox');
    fireEvent.change(box, { target: { value: 'd' } });
    fireEvent.change(box, { target: { value: 'da' } });
    expect(screen.getByTestId('search')).toHaveTextContent('?state=OH&q=da');
    fireEvent.click(screen.getByRole('button', { name: 'back' }));
    expect(screen.getByTestId('search')).toHaveTextContent('?state=OH&q=da');
  });

  test('an empty page without a search says no parks were found', async () => {
    renderExplorePage({
      apis: {
        getParks: jest
          .fn()
          .mockResolvedValue({ parks: [], pageCount: 0, total: 0 }),
      },
    });
    expectSearchCat(await screen.findByText('No parks match these filters.'));
    expect(
      screen.queryByText('No parks match that search.'),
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
      total: 36,
    }));
    renderExplorePage({ apis: { getParks }, path: '/' });
    const order = () =>
      screen
        .getAllByRole('button', { name: / details$/ })
        .map((button) => button.getAttribute('aria-label'));

    await screen.findByRole('button', { name: 'Arches OH details' });
    expect(getParks).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, sort: 'name' }),
    );

    fireEvent.change(screen.getByLabelText('Sort by'), {
      target: { value: 'activities' },
    });

    await screen.findByRole('button', { name: 'Zion OH details' });
    expect(getParks).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, sort: 'activities' }),
    );
    expect(order()).toEqual(['Bryce OH details', 'Zion OH details']);

    fireEvent.change(screen.getByLabelText('Sort by'), {
      target: { value: 'name' },
    });

    await screen.findByRole('button', { name: 'Arches OH details' });
    expect(order()).toEqual(['Arches OH details', 'Bryce OH details']);
  });
});

describe('Explore lazy loading', () => {
  const TOTAL_PAGES = AUTO_LOAD_PAGES + 2;
  const TOTAL = PARKS_PAGE_SIZE * TOTAL_PAGES;
  const parkOf = (index: number) => ({
    parkId: `park-${index}`,
    name: `Park ${index}`,
    activities: [],
    topics: [],
  });
  const pagedParks = (failPage?: number) => {
    let failed = false;
    return jest.fn(({ page }: { page: number }) => {
      if (page === failPage && !failed) {
        failed = true;
        return Promise.reject(new Error('Network Error'));
      }
      return Promise.resolve({
        parks: Array.from({ length: PARKS_PAGE_SIZE }, (_, i) =>
          parkOf((page - 1) * PARKS_PAGE_SIZE + i),
        ),
        pageCount: TOTAL_PAGES,
        total: TOTAL,
      });
    });
  };
  const rowCount = () =>
    screen.queryAllByRole('button', { name: /^Add to trip: / }).length;
  const rowsAre = (count: number) =>
    waitFor(() => expect(rowCount()).toBe(count));

  test('loads pages on its own up to the cap, then a button loads one page per press', async () => {
    const getParks = pagedParks();
    renderExplorePage({ apis: { getParks } });
    await rowsAre(PARKS_PAGE_SIZE);
    expect(
      screen.queryByRole('button', { name: /^Show \d+ more$/ }),
    ).toBeNull();

    act(() => mockAllIsIntersecting(true));
    await rowsAre(PARKS_PAGE_SIZE * AUTO_LOAD_PAGES);

    expect(getParks).toHaveBeenCalledTimes(AUTO_LOAD_PAGES);
    expect(screen.queryByRole('navigation', { name: 'Pages' })).toBeNull();
    expect(
      screen.getByText(
        `${PARKS_PAGE_SIZE * AUTO_LOAD_PAGES} of ${TOTAL} parks`,
      ),
    ).toBeVisible();

    fireEvent.click(
      screen.getByRole('button', { name: `Show ${PARKS_PAGE_SIZE} more` }),
    );
    await rowsAre(PARKS_PAGE_SIZE * (AUTO_LOAD_PAGES + 1));
    expect(
      screen.getByText(
        `Showing ${PARKS_PAGE_SIZE * (AUTO_LOAD_PAGES + 1)} of ${TOTAL} parks`,
      ),
    ).toBeInTheDocument();

    const lastPress = screen.getByRole('button', {
      name: `Show ${PARKS_PAGE_SIZE} more`,
    });
    lastPress.focus();
    fireEvent.click(lastPress);
    await rowsAre(TOTAL);
    expect(screen.getByText(`That's all ${TOTAL} parks`)).toHaveFocus();
    expect(screen.getByText(`${TOTAL} parks`)).toBeInTheDocument();
  });

  test('a failed next page keeps the list, shows a retry, and does not loop', async () => {
    const getParks = pagedParks(2);
    renderExplorePage({ apis: { getParks } });
    await rowsAre(PARKS_PAGE_SIZE);

    act(() => mockAllIsIntersecting(true));
    expect(await screen.findByText("Couldn't load more parks")).toBeVisible();
    act(() => mockAllIsIntersecting(true));
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(rowCount()).toBe(PARKS_PAGE_SIZE);
    expect(getParks).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    // The list end still counts as in view, so the page after may load by itself.
    await waitFor(() =>
      expect(rowCount()).toBeGreaterThanOrEqual(PARKS_PAGE_SIZE * 2),
    );
    expect(getParks).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({ page: 2 }),
    );
    expect(screen.queryByText("Couldn't load more parks")).toBeNull();
  });

  test('a failed press moves focus to the notice, and a retry moves it to the new end', async () => {
    renderExplorePage({ apis: { getParks: pagedParks(AUTO_LOAD_PAGES + 1) } });
    await rowsAre(PARKS_PAGE_SIZE);
    act(() => mockAllIsIntersecting(true));
    await rowsAre(PARKS_PAGE_SIZE * AUTO_LOAD_PAGES);
    const showMore = screen.getByRole('button', {
      name: `Show ${PARKS_PAGE_SIZE} more`,
    });
    showMore.focus();

    fireEvent.click(showMore);
    const notice = (
      await screen.findByText("Couldn't load more parks")
    ).closest('[data-list-end]');
    await waitFor(() => expect(notice).toHaveFocus());

    const retry = screen.getByRole('button', { name: 'Try again' });
    retry.focus();
    fireEvent.click(retry);
    await rowsAre(PARKS_PAGE_SIZE * (AUTO_LOAD_PAGES + 1));
    expect(
      screen.getByRole('button', { name: `Show ${PARKS_PAGE_SIZE} more` }),
    ).toHaveFocus();
  });

  test('a press that lands after the user moved on does not steal focus', async () => {
    renderExplorePage({ apis: { getParks: pagedParks() } });
    await rowsAre(PARKS_PAGE_SIZE);
    act(() => mockAllIsIntersecting(true));
    await rowsAre(PARKS_PAGE_SIZE * AUTO_LOAD_PAGES);
    const showMore = () =>
      screen.getByRole('button', { name: `Show ${PARKS_PAGE_SIZE} more` });
    fireEvent.click(showMore());
    await rowsAre(PARKS_PAGE_SIZE * (AUTO_LOAD_PAGES + 1));
    fireEvent.click(showMore());
    const heart = screen.getAllByRole('button', { name: /Save/ })[0];
    heart.focus();
    await rowsAre(PARKS_PAGE_SIZE * (AUTO_LOAD_PAGES + 2));

    expect(screen.getByText(`That's all ${TOTAL} parks`)).not.toHaveFocus();
    expect(heart).toHaveFocus();
  });

  describe('scroll buttons', () => {
    const scrollTo = jest.fn();
    const scrollTop = (y: number) => {
      Object.defineProperty(window, 'scrollY', {
        value: y,
        configurable: true,
      });
      act(() => void window.dispatchEvent(new Event('scroll')));
    };
    const originalMatchMedia = window.matchMedia;
    const originalScrollTo = window.scrollTo;
    const stubReducedMotion = (reduces: boolean) => {
      window.matchMedia = (query: string) =>
        ({
          ...originalMatchMedia(query),
          matches: reduces && query.includes('reduce'),
        }) as MediaQueryList;
    };
    const loadToTheButton = async () => {
      renderExplorePage({ apis: { getParks: pagedParks() } });
      await rowsAre(PARKS_PAGE_SIZE);
      act(() => mockAllIsIntersecting(true));
      await rowsAre(PARKS_PAGE_SIZE * AUTO_LOAD_PAGES);
    };

    beforeEach(() => {
      window.scrollTo = scrollTo;
      stubReducedMotion(false);
    });
    afterEach(() => {
      scrollTop(0);
      window.matchMedia = originalMatchMedia;
      window.scrollTo = originalScrollTo;
    });

    test('shows only after the user scrolls past one screen', async () => {
      renderExplorePage({ apis: { getParks: pagedParks() } });
      await rowsAre(PARKS_PAGE_SIZE);
      const buttons = () => screen.queryByRole('group', { name: 'Scroll' });

      expect(buttons()).toBeNull();
      scrollTop(window.innerHeight);
      expect(buttons()).toBeNull();
      scrollTop(window.innerHeight + 1);
      expect(
        within(buttons()!).getByRole('button', { name: 'Back to top' }),
      ).toBeVisible();
      expect(
        within(buttons()!).getByRole('button', { name: 'Jump to end' }),
      ).toBeVisible();
      scrollTop(0);
      expect(buttons()).toBeNull();
    });

    test.each([
      [false, 'smooth'],
      [true, 'auto'],
    ])(
      'Back to top scrolls to the top (reduced motion %s: %s) and focuses the summary',
      async (reduces, behavior) => {
        stubReducedMotion(reduces);
        await loadToTheButton();
        scrollTop(5000);

        fireEvent.click(screen.getByRole('button', { name: 'Back to top' }));

        expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior });
        expect(screen.getByText(`${TOTAL} parks`).closest('p')).toHaveFocus();
      },
    );

    test('Jump to end scrolls to the Show more button without loading more pages', async () => {
      await loadToTheButton();
      scrollTop(5000);
      const showMore = screen.getByRole('button', {
        name: `Show ${PARKS_PAGE_SIZE} more`,
      });

      fireEvent.click(screen.getByRole('button', { name: 'Jump to end' }));

      expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
        block: 'end',
        behavior: 'smooth',
      });
      expect(
        (Element.prototype.scrollIntoView as jest.Mock).mock.contexts.at(-1),
      ).toBe(showMore);
      expect(showMore).toHaveFocus();
      expect(rowCount()).toBe(PARKS_PAGE_SIZE * AUTO_LOAD_PAGES);
    });
  });

  test('a new search starts again at page 1 and the summary keeps the full total', async () => {
    const getParks = pagedParks();
    renderExplorePage({ apis: { getParks } });
    await rowsAre(PARKS_PAGE_SIZE);
    act(() => mockAllIsIntersecting(true));
    await rowsAre(PARKS_PAGE_SIZE * AUTO_LOAD_PAGES);
    expect(screen.getByText(`${TOTAL} parks`)).toBeInTheDocument();

    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'zion' },
    });

    await waitFor(() =>
      expect(getParks).toHaveBeenLastCalledWith(
        expect.objectContaining({ q: 'zion', page: 1 }),
      ),
    );
    await rowsAre(PARKS_PAGE_SIZE);
  });
});

describe('Explore nearest sort', () => {
  const PERMISSION_DENIED = 1;
  const POSITION_UNAVAILABLE = 2;
  const TIMEOUT = 3;

  const parkAway = (miles: number): Park => ({
    ...mockParks[0],
    parkId: 'near',
    name: 'Near Park',
    distanceMiles: miles,
    activities: [],
  });
  const nearestFirst = jest.fn(async ({ sort }: { sort: string }) => ({
    parks:
      sort === 'nearest'
        ? [parkAway(83.6)]
        : [{ ...parkAway(0), distanceMiles: undefined }],
    pageCount: 1,
    total: 1,
  }));
  const fixAt = (latitude: number, longitude: number) => ({
    getCurrentPosition: jest.fn((onFix) =>
      onFix({ coords: { latitude, longitude } }),
    ),
  });
  const failWith = (code: number) => ({
    getCurrentPosition: jest.fn((_onFix, onError) => onError({ code })),
  });
  const pickNearest = () =>
    fireEvent.change(screen.getByLabelText('Sort by'), {
      target: { value: 'nearest' },
    });

  beforeEach(() => nearestFirst.mockClear());

  test('asks the browser for the location only when Nearest to me is picked, then lists by distance without putting the location in the URL', async () => {
    const geolocation = fixAt(38.6649, -109.5651);
    renderExplorePage({ apis: { getParks: nearestFirst }, geolocation });
    await screen.findByRole('button', { name: 'Near Park OH details' });
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();
    expect(
      screen.queryByRole('button', { name: /mi away/ }),
    ).not.toBeInTheDocument();

    pickNearest();

    await screen.findByRole('button', {
      name: 'Near Park OH, 84 mi away details',
    });
    expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(nearestFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        page: 1,
        sort: 'nearest',
        near: { lat: 38.66, lon: -109.57 },
      }),
    );
    expect(screen.getByText('84 mi')).toBeInTheDocument();
    expect(screen.getByLabelText('Sort by')).toHaveValue('nearest');
    expect(screen.getByTestId('search')).toHaveTextContent(/^\?sort=nearest$/);

    fireEvent.change(screen.getByLabelText('Sort by'), {
      target: { value: 'name' },
    });

    await screen.findByRole('button', { name: 'Near Park OH details' });
    expect(screen.queryByText('84 mi')).not.toBeInTheDocument();
    expect(screen.getByTestId('search')).toHaveTextContent(/^$/);

    pickNearest();

    await screen.findByText('84 mi');
    expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(2);
  });

  test.each([
    [PERMISSION_DENIED, /allow location/i],
    [POSITION_UNAVAILABLE, /couldn't find your location/i],
    [TIMEOUT, /couldn't find your location/i],
  ])(
    'a location error %i keeps the current sort and says what to do',
    async (code, notice) => {
      renderExplorePage({
        apis: { getParks: nearestFirst },
        geolocation: failWith(code),
      });
      await screen.findByRole('button', { name: 'Near Park OH details' });

      pickNearest();

      expect(await screen.findByText(notice)).toBeInTheDocument();
      expect(screen.getByLabelText('Sort by')).toHaveValue('name');
      expect(screen.getByTestId('search')).toHaveTextContent(/^$/);
      expect(nearestFirst).not.toHaveBeenCalledWith(
        expect.objectContaining({ sort: 'nearest' }),
      );
    },
  );

  test('a location notice carries an icon', async () => {
    renderExplorePage({
      apis: { getParks: nearestFirst },
      geolocation: failWith(PERMISSION_DENIED),
    });
    await screen.findByRole('button', { name: 'Near Park OH details' });
    const idleNotice = screen
      .getAllByRole('status')
      .find((status) => status.className.includes('notice'));
    expect(idleNotice).toBeEmptyDOMElement();

    pickNearest();

    const notice = (await screen.findByText(/allow location/i)).closest(
      '[role="status"]',
    );
    expect(notice).toBe(idleNotice);
    expect(notice?.querySelector('svg')).not.toBeNull();
  });

  test('shows a loading state while the browser looks for the location', async () => {
    renderExplorePage({
      apis: { getParks: nearestFirst },
      geolocation: { getCurrentPosition: jest.fn() },
    });
    await screen.findByRole('button', { name: 'Near Park OH details' });

    pickNearest();

    expect(
      await screen.findByText('Finding your location…'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Sort by')).toHaveValue('name');
  });

  test('a browser without geolocation gets the notice and keeps the sort', async () => {
    renderExplorePage({
      apis: { getParks: nearestFirst },
      geolocation: null as unknown as Geolocator,
    });
    await screen.findByRole('button', { name: 'Near Park OH details' });

    pickNearest();

    expect(
      await screen.findByText(/couldn't find your location/i),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Sort by')).toHaveValue('name');
  });

  test('a fix that arrives after another sort was chosen changes neither the sort nor the notice', async () => {
    let giveFix: (fix: unknown) => void = () => {};
    let refuse: (error: unknown) => void = () => {};
    const slow = {
      getCurrentPosition: jest.fn((onFix, onError) => {
        giveFix = onFix;
        refuse = onError;
      }),
    };
    renderExplorePage({ apis: { getParks: nearestFirst }, geolocation: slow });
    await screen.findByRole('button', { name: 'Near Park OH details' });

    pickNearest();
    await screen.findByText('Finding your location…');
    fireEvent.change(screen.getByLabelText('Sort by'), {
      target: { value: 'activities' },
    });
    act(() => refuse({ code: PERMISSION_DENIED }));

    expect(screen.queryByText(/Location is off/)).not.toBeInTheDocument();
    act(() => giveFix({ coords: { latitude: 1, longitude: 2 } }));
    expect(screen.getByLabelText('Sort by')).toHaveValue('activities');
    expect(nearestFirst).not.toHaveBeenCalledWith(
      expect.objectContaining({ sort: 'nearest' }),
    );
  });

  test('a link with sort=nearest and no location in memory lists by name and does not ask the browser', async () => {
    const geolocation = fixAt(1, 2);
    renderExplorePage({
      apis: { getParks: nearestFirst },
      geolocation,
      path: '/?sort=nearest',
    });

    await screen.findByRole('button', { name: 'Near Park OH details' });
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Sort by')).toHaveValue('name');
  });
});

describe('Explore retry focus', () => {
  const failingOnce = <T,>(value: T) =>
    jest
      .fn<Promise<T>, []>()
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValue(value);

  test.each([
    [
      'list',
      '/',
      () => ({
        getParks: failingOnce({ parks: mockParks, pageCount: 1, total: 12 }),
      }),
      () => screen.findByText(mockParks[0].name as string),
    ],
    [
      'map',
      '/?view=map',
      () => ({ getPins: failingOnce(PINS) }),
      () => screen.findByTestId('parks-map'),
    ],
  ])(
    'a retry that loads the %s moves focus to the page heading',
    async (_view, path, apis, loaded) => {
      renderExplorePage({ apis: apis(), path });

      const retry = await screen.findByRole('button', { name: 'Try again' });
      retry.focus();
      fireEvent.click(retry);

      await loaded();
      expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
    },
  );
});
