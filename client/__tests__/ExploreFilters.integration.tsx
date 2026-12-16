import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router';
import Explore from '../src/pages/Explore';
import { ApiProvider } from '../src/api/ApiProvider';
import type { ParkFilterOptions } from '../src/api/ParksApi';
import type { ParkFilters } from '../src/lib/parkFilters';
import { TripDraftProvider } from '../src/contexts/TripDraftContext';
import type { Park } from '../src/types';
import { newQueryClient, stubApis } from './support/stubApis';

jest.mock('../src/components/ParksMapView', () => ({
  __esModule: true,
  default: () => null,
}));

const park = (parkId: string, name: string): Park => ({
  parkId,
  parkCode: parkId,
  name,
  city: 'Town',
  state: 'UT',
  activities: [],
  topics: [],
});
const ALL_PARKS = [park('zion', 'Zion'), park('arches', 'Arches')];

type FilterOptionsSource =
  ParkFilterOptions | ((filters: ParkFilters) => Promise<ParkFilterOptions>);

const filterOptions = (total = 12): ParkFilterOptions => ({
  total,
  options: {
    type: [
      { value: 'national-park', label: 'National Parks', count: 8 },
      { value: 'historic', label: 'Historic Sites and Parks', count: 0 },
    ],
    state: [
      { value: 'AK', label: 'Alaska', count: 0 },
      { value: 'AZ', label: 'Arizona', count: 4 },
      { value: 'UT', label: 'Utah', count: 5 },
    ],
    act: [
      { value: 'Hiking', label: 'Hiking', count: 9 },
      { value: 'Biking', label: 'Biking', count: 5 },
    ],
    scene: [{ value: 'coast', label: 'Coast', count: 3 }],
    free: [{ value: '1', label: 'No entrance fee', count: 6 }],
    camp: [
      { value: 'any', label: 'Any camping', count: 7 },
      { value: 'rv', label: 'RV camping', count: 0 },
    ],
    pets: [{ value: '1', label: 'Dog-friendly', count: 4 }],
    winter: [{ value: '1', label: 'Good in winter', count: 2 }],
  },
});

const SCENES = [
  'canyons',
  'coast',
  'forests',
  'lakes',
  'mountains',
  'rivers',
].map((value) => ({
  value,
  label: value[0].toUpperCase() + value.slice(1),
  count: 3,
}));

const withScenes = (): ParkFilterOptions => {
  const base = filterOptions();
  return { ...base, options: { ...base.options, scene: SCENES } };
};

const BackButton = () => {
  const navigate = useNavigate();
  return (
    <button
      type='button'
      onClick={() => navigate(-1)}
    >
      Back
    </button>
  );
};

const renderExplore = ({
  path = '/',
  getFilterOptions = jest.fn().mockResolvedValue(filterOptions()),
  favorites = [] as string[],
} = {}) => {
  const getParks = jest
    .fn()
    .mockResolvedValue({ parks: ALL_PARKS, pageCount: 1 });
  render(
    <QueryClientProvider client={newQueryClient()}>
      <ApiProvider
        apis={stubApis({
          favorites: { list: jest.fn().mockResolvedValue(favorites) },
          parks: {
            getParks,
            getFilterOptions,
            getParksByIds: jest.fn(async (ids: string[]) =>
              ALL_PARKS.filter(({ parkId }) => ids.includes(parkId)),
            ),
          },
        })}
      >
        <TripDraftProvider initialVisitDate='2025-03-10'>
          <MemoryRouter initialEntries={[path]}>
            <BackButton />
            <Routes>
              <Route
                path='/'
                element={<Explore />}
              />
            </Routes>
          </MemoryRouter>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );
  return { getParks, getFilterOptions };
};

const lastRequest = (getParks: jest.Mock) =>
  getParks.mock.lastCall?.[0] as { type: string[]; state: string[] };
const activityOrder = () =>
  within(screen.getByRole('dialog'))
    .getAllByRole('checkbox', { name: /^(Hiking|Biking)/ })
    .map((box) => box.closest('label')?.textContent?.split(' ')[0]);
const openSheet = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
const checkbox = (name: RegExp) => screen.findByRole('checkbox', { name });

describe('Explore filter chips and sheet', () => {
  // findBy and waitFor count fake time here, so a process stall cannot expire them.
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('a chip and two states filter the list, and Back undoes the last change', async () => {
    const { getParks } = renderExplore();

    fireEvent.click(
      await screen.findByRole('button', { name: 'National Parks' }),
    );
    openSheet();
    fireEvent.click(await checkbox(/^Arizona/));
    fireEvent.click(await checkbox(/^Utah/));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Show 12 parks' }),
    );

    await waitFor(() =>
      expect(lastRequest(getParks)).toMatchObject({
        type: ['national-park'],
        state: ['AZ', 'UT'],
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Remove UT' })).toBeNull(),
    );
    expect(
      screen.getByRole('button', { name: 'Remove AZ' }),
    ).toBeInTheDocument();
  });

  test.each<[string, string, () => Promise<void>, FilterOptionsSource?]>([
    [
      'Saved mode hides search and Filters, counts parks and Clear restores them',
      '/?saved=1',
      async () => {
        expect(await screen.findByText('Saved · 2 parks')).toBeInTheDocument();
        expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Filters' })).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
        expect(await screen.findByRole('searchbox')).toBeInTheDocument();
      },
    ],
    [
      'the map keeps its search in Saved mode',
      '/?view=map&saved=1',
      async () => {
        expect(await screen.findByRole('searchbox')).toBeInTheDocument();
      },
    ],
    [
      'removing the last chip moves focus to the one before it',
      '/?act=a%22b,c',
      async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Remove c' }));
        await waitFor(() =>
          expect(
            screen.getByRole('button', { name: 'Remove a"b' }),
          ).toHaveFocus(),
        );
      },
    ],
    [
      'a group at its cap disables its unselected options',
      '/?scene=canyons,coast,forests,lakes,mountains',
      async () => {
        openSheet();
        expect(await checkbox(/^Rivers/)).toBeDisabled();
        expect(await checkbox(/^Lakes/)).toBeEnabled();
      },
      withScenes(),
    ],
    [
      'reopening the sheet after a filter takes the activity order from the fresh response',
      '/',
      async () => {
        openSheet();
        await checkbox(/^Hiking/);
        fireEvent.click(screen.getByRole('button', { name: /^Show/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Coast' }));
        openSheet();
        await waitFor(() =>
          expect(activityOrder()).toEqual(['Biking', 'Hiking']),
        );
      },
      async (filters) => {
        const base = filterOptions();
        if (!filters.scene.length) return base;
        await new Promise((resolve) => setTimeout(resolve, 50));
        const act = [
          { value: 'Biking', label: 'Biking', count: 7 },
          { value: 'Hiking', label: 'Hiking', count: 2 },
        ];
        return { ...base, options: { ...base.options, act } };
      },
    ],
    [
      'options that arrive after the event loop stalls for 1.1 s still show',
      '/',
      async () => {
        openSheet();
        expect(await checkbox(/^Utah/)).toBeEnabled();
      },
      async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1100);
        await new Promise((resolve) => setTimeout(resolve, 0));
        return filterOptions();
      },
    ],
    [
      'the footer says "Show 1 park" for one match',
      '/',
      async () => {
        openSheet();
        expect(
          await screen.findByRole('button', { name: 'Show 1 park' }),
        ).toBeInTheDocument();
      },
      filterOptions(1),
    ],
    [
      'Clear all drops every filter',
      '/?type=national-park&state=UT',
      async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
        await waitFor(() =>
          expect(
            screen.queryByRole('button', { name: 'Clear all' }),
          ).toBeNull(),
        );
        expect(
          screen.getByRole('button', { name: 'National Parks' }),
        ).toHaveAttribute('aria-pressed', 'false');
      },
    ],
    [
      'a chip removes just its own value',
      '/?state=AZ,UT',
      async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Remove UT' }));
        await waitFor(() =>
          expect(
            screen.queryByRole('button', { name: 'Remove UT' }),
          ).toBeNull(),
        );
        expect(
          screen.getByRole('button', { name: 'Remove AZ' }),
        ).toBeInTheDocument();
      },
    ],
    [
      'a zero-count option is disabled',
      '/',
      async () => {
        openSheet();
        expect(await checkbox(/^Alaska/)).toBeDisabled();
        expect(await checkbox(/^Utah/)).toBeEnabled();
      },
    ],
    [
      'the Practical group offers camping, dogs and winter, and zero counts are disabled',
      '/',
      async () => {
        openSheet();
        expect(await checkbox(/^Any camping/)).toBeEnabled();
        expect(await checkbox(/^RV camping/)).toBeDisabled();
        expect(await checkbox(/^Dog-friendly/)).toBeEnabled();
        expect(await checkbox(/^Good in winter/)).toBeEnabled();
      },
    ],
    [
      'Dog-friendly and Camping chips are pressed from the URL, and RV and winter show as removable chips',
      '/?pets=1&camp=rv&winter=1',
      async () => {
        expect(
          screen.getByRole('button', { name: 'Dog-friendly' }),
        ).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByRole('button', { name: 'Camping' })).toHaveAttribute(
          'aria-pressed',
          'false',
        );
        fireEvent.click(
          screen.getByRole('button', { name: 'Remove RV camping' }),
        );
        await waitFor(() =>
          expect(
            screen.queryByRole('button', { name: 'Remove RV camping' }),
          ).toBeNull(),
        );
        expect(
          screen.getByRole('button', { name: 'Remove Good in winter' }),
        ).toBeInTheDocument();
      },
    ],
    [
      'the Camping chip asks for any camping and Clear all drops the new filters',
      '/',
      async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Camping' }));
        await waitFor(() =>
          expect(
            screen.getByRole('button', { name: 'Camping' }),
          ).toHaveAttribute('aria-pressed', 'true'),
        );
        fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
        await waitFor(() =>
          expect(
            screen.getByRole('button', { name: 'Camping' }),
          ).toHaveAttribute('aria-pressed', 'false'),
        );
      },
    ],
    [
      'a selected zero-count option stays enabled',
      '/?state=AK',
      async () => {
        openSheet();
        const alaska = await checkbox(/^Alaska/);
        expect(alaska).toBeEnabled();
        expect(alaska).toBeChecked();
      },
    ],
  ])('%s', async (_name, path, check, options = filterOptions()) => {
    renderExplore({
      path,
      favorites: ['zion', 'arches'],
      getFilterOptions: jest.fn(async (filters: ParkFilters) =>
        typeof options === 'function' ? options(filters) : options,
      ),
    });
    await check();
  });

  test('when the options request fails the sheet still filters, without counts', async () => {
    const { getParks } = renderExplore({
      getFilterOptions: jest.fn().mockRejectedValue(new Error('offline')),
    });
    openSheet();

    const utah = await checkbox(/^UT$/);
    expect(
      screen.getByRole('button', { name: 'Show parks' }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('dialog')).queryAllByText(/^\d+$/),
    ).toHaveLength(0);
    fireEvent.click(utah);

    await waitFor(() =>
      expect(lastRequest(getParks)).toMatchObject({ state: ['UT'] }),
    );
  });
});
