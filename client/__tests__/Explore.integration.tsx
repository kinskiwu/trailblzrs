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
import { ApiProvider, type Apis } from '../src/api/ApiProvider';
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

const renderExplorePage = ({
  apis: { createTrip, ...parks },
  initialPicks = [],
  path = '/',
}: {
  apis: Partial<{
    getParks: Apis['parks']['getParks'];
    getParksByIds: Apis['parks']['getParksByIds'];
    getPins: Apis['parks']['getPins'];
    createTrip: Apis['trips']['createTrip'];
  }>;
  initialPicks?: string[];
  path?: string;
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
      screen.queryByRole('button', { name: /to trip$/ }),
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
      screen.queryByRole('button', { name: /to trip$/ }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'List' }));

    expect(
      await screen.findByRole('button', { name: /^Add .* to trip$/ }),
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
        within(row).getByRole('button', { name: /^Add .* to trip$/ }),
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

  test('Explore loads no map until Map is tapped, and List brings the rows back', async () => {
    const getPins = jest.fn().mockResolvedValue(PINS);
    renderExplorePage({ apis: { getPins } });
    await screen.findAllByRole('listitem');
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    await screen.findByText('Page 2 of 3');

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
    await screen.findAllByRole('button', { name: /^Add .* to trip$/ });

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
        .mockResolvedValue({ parks: mockParks, pageCount: 3, total: 36 });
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
        total: 12,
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
        getParks: jest
          .fn()
          .mockResolvedValue({ parks: [], pageCount: 0, total: 0 }),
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
      total: 36,
    }));
    renderExplorePage({ apis: { getParks }, path: '/?page=2' });
    const order = () =>
      screen
        .getAllByRole('button', { name: / details$/ })
        .map((button) => button.getAttribute('aria-label'));

    await screen.findByRole('button', { name: 'Arches OH details' });
    expect(getParks).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2, sort: 'name' }),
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
    expect(getParks).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, sort: 'name' }),
    );
  });
});
