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
import { NearMeProvider } from '../src/contexts/NearMeContext';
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
  total = ALL_PARKS.length,
} = {}) => {
  const getParks = jest
    .fn()
    .mockResolvedValue({ parks: ALL_PARKS, pageCount: 1, total });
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
        <TripDraftProvider>
          <NearMeProvider>
            <MemoryRouter initialEntries={[path]}>
              <BackButton />
              <Routes>
                <Route
                  path='/'
                  element={<Explore />}
                />
              </Routes>
            </MemoryRouter>
          </NearMeProvider>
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
  fireEvent.click(screen.getByRole('button', { name: /^Filters/ }));
const checkbox = (name: RegExp) => screen.findByRole('checkbox', { name });

describe('Explore filters sheet and summary', () => {
  // findBy and waitFor count fake time here, so a process stall cannot expire them.
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('three sheet choices filter the list, and Back undoes the last change', async () => {
    const { getParks } = renderExplore();

    openSheet();
    fireEvent.click(await checkbox(/^National Parks/));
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

    expect(
      await screen.findByRole('button', { name: 'Filters, 2 on' }),
    ).toBeInTheDocument();
    expect(screen.getByText('2 filters')).toBeInTheDocument();
  });

  test.each<[string, string, () => Promise<void>, FilterOptionsSource?]>([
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
        fireEvent.click(await checkbox(/^Coast/));
        fireEvent.click(screen.getByRole('button', { name: /^Show/ }));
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
      'every quick choice is in the sheet',
      '/',
      async () => {
        openSheet();
        for (const name of [
          /^National Parks/,
          /^No entrance fee/,
          /^Dog-friendly/,
          /^Any camping/,
          /^Coast/,
        ])
          expect(await checkbox(name)).toBeEnabled();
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

  test('the summary counts filters, the badge matches, and Clear drops them and keeps the search', async () => {
    const { getParks } = renderExplore({
      path: '/?q=zi&type=national-park&state=UT&pets=1&camp=rv',
      total: 7,
    });

    expect(await screen.findByText('7 parks')).toBeInTheDocument();
    expect(screen.getByText('4 filters')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Filters, 4 on' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Clear all filters' }));

    await waitFor(() =>
      expect(screen.queryByText(/filters?$/)).not.toBeInTheDocument(),
    );
    expect(await screen.findByText('7 parks')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Filters' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Clear all filters' }),
    ).toBeNull();
    expect(screen.getByRole('searchbox')).toHaveValue('zi');
    expect((await screen.findByText('7 parks')).closest('p')).toHaveFocus();
    expect(lastRequest(getParks)).toMatchObject({ type: [], state: [] });
  });

  test.each([
    ['/', 1, '1 park', 'Filters'],
    ['/?winter=1', 1, '1 park', 'Filters, 1 on'],
  ])('%s with %i total reads "%s"', async (path, total, summary, label) => {
    renderExplore({ path, total });

    expect(await screen.findByText(summary)).toBeInTheDocument();
    if (label.endsWith('1 on'))
      expect(screen.getByText('1 filter')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
  });
});
