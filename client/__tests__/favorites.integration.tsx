import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { act } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import Parks from '../src/pages/Parks';
import { ApiProvider } from '../src/api/ApiProvider';
import { TripDraftProvider } from '../src/contexts/TripDraftContext';
import type { Park } from '../src/types';
import { unusedApis } from './support/unusedApis';

const arches: Park = {
  parkId: 'arches',
  parkCode: 'arch',
  name: 'Arches',
  city: 'Moab',
  state: 'UT',
  image: 'https://img.example/arches.jpg',
  imageAlt: 'Delicate Arch at sunrise',
  activities: ['Hiking'],
  historicalRelevance: [],
};
const zion: Park = {
  parkId: 'zion',
  parkCode: 'zion',
  name: 'Zion',
  city: 'Springdale',
  state: 'UT',
  image: 'https://img.example/zion.jpg',
  imageAlt: 'Angels Landing ridge',
  activities: ['Hiking'],
  historicalRelevance: [],
};
const allParks = [arches, zion];

const httpError = (status: number) =>
  Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    response: { status },
  });

const renderExplore = ({
  path = '/',
  name = 'Ana Wu',
  list = jest.fn().mockResolvedValue([]),
  add = jest.fn().mockResolvedValue(undefined),
  remove = jest.fn().mockResolvedValue(undefined),
}: {
  path?: string;
  name?: string;
  list?: jest.Mock;
  add?: jest.Mock;
  remove?: jest.Mock;
} = {}) => {
  const getSession = jest.fn().mockResolvedValue({ userId: 'u1', name });
  const getParksByIds = jest.fn(async (ids: string[]) =>
    allParks.filter(({ parkId }) => ids.includes(parkId)),
  );
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ApiProvider
        apis={{
          ...unusedApis,
          auth: { ...unusedApis.auth, getSession },
          favorites: { list, add, remove },
          parks: {
            getParks: jest
              .fn()
              .mockResolvedValue({ parks: allParks, pageCount: 1 }),
            getParksByIds,
            getPins: jest.fn().mockResolvedValue([]),
            getAlerts: jest.fn(),
          },
          trips: {
            getTrip: jest.fn(),
            listTrips: jest.fn(),
            createTrip: jest.fn(),
            updateTrip: jest.fn(),
            getTripRoute: jest.fn(),
          },
        }}
      >
        <TripDraftProvider initialVisitDate='2025-03-10'>
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route
                path='/'
                element={<Parks />}
              />
            </Routes>
          </MemoryRouter>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );
  return { getSession, getParksByIds, add, remove };
};

const heartFor = (parkName: string) =>
  screen.findByRole('button', { name: `Save ${parkName}` });

describe('Favourites on Explore', () => {
  let originalConsoleError: typeof console.error;

  beforeAll(() => {
    originalConsoleError = console.error;
    console.error = jest.fn();
  });

  afterAll(() => {
    console.error = originalConsoleError;
  });

  test('the greeting uses the first name', async () => {
    renderExplore();
    expect(
      await screen.findByRole('heading', { name: 'Where to, Ana?' }),
    ).toBeInTheDocument();
  });

  test('a blank name greets without a comma', async () => {
    const { getSession } = renderExplore({ name: '  ' });

    await waitFor(() => expect(getSession).toHaveBeenCalled());
    await act(async () => {});

    expect(
      screen.getByRole('heading', { name: 'Where to?' }),
    ).toBeInTheDocument();
  });

  test('the heart turns on before the request resolves, and off again on a remove', async () => {
    let resolveAdd: () => void = () => {};
    const add = jest.fn(
      () => new Promise<void>((resolve) => (resolveAdd = resolve)),
    );
    const list = jest.fn().mockResolvedValue([]);
    const { remove } = renderExplore({ add, list });

    const heart = await heartFor('Arches');
    expect(heart).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(heart);
    await waitFor(() => expect(heart).toHaveAttribute('aria-pressed', 'true'));
    expect(add).toHaveBeenCalledWith('arches');

    list.mockResolvedValue(['arches']);
    await act(async () => resolveAdd());
    await waitFor(() => expect(heart).toHaveAttribute('aria-pressed', 'true'));

    list.mockResolvedValue([]);
    fireEvent.click(heart);

    await waitFor(() => expect(heart).toHaveAttribute('aria-pressed', 'false'));
    expect(remove).toHaveBeenCalledWith('arches');
  });

  test('a saved park starts pressed', async () => {
    renderExplore({ list: jest.fn().mockResolvedValue(['arches']) });

    await waitFor(async () =>
      expect(await heartFor('Arches')).toHaveAttribute('aria-pressed', 'true'),
    );
    expect(await heartFor('Zion')).toHaveAttribute('aria-pressed', 'false');
  });

  test.each([
    [httpError(429), 'Too many saves. Wait a minute and try again.'],
    [httpError(404), 'That park is no longer available.'],
    [new Error('Network Error'), "Couldn't save this park. Try again."],
  ])(
    'a failed save puts the heart back and says why (%s)',
    async (error, message) => {
      renderExplore({ add: jest.fn().mockRejectedValue(error) });

      const heart = await heartFor('Arches');
      fireEvent.click(heart);

      expect(await screen.findByText(message)).toHaveAttribute(
        'role',
        'status',
      );
      expect(heart).toHaveAttribute('aria-pressed', 'false');
    },
  );

  test('the Saved chip shows only favourited parks', async () => {
    const { getParksByIds } = renderExplore({
      list: jest.fn().mockResolvedValue(['zion']),
    });
    await screen.findByRole('heading', { name: 'Arches' });

    fireEvent.click(screen.getByRole('button', { name: 'Saved' }));

    expect(
      await screen.findByRole('heading', { name: 'Zion' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Arches' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Saved' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(getParksByIds).toHaveBeenCalledWith(['zion']);

    fireEvent.click(screen.getByRole('button', { name: 'All' }));

    expect(
      await screen.findByRole('heading', { name: 'Arches' }),
    ).toBeInTheDocument();
  });

  test('?saved=1 opens on the Saved chip', async () => {
    renderExplore({
      path: '/?saved=1',
      list: jest.fn().mockResolvedValue(['zion']),
    });

    expect(
      await screen.findByRole('heading', { name: 'Zion' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Saved' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test("park photos use the park's image alt text, and the detail sheet has a heart", async () => {
    renderExplore();

    expect(
      await screen.findByAltText('Delicate Arch at sunrise'),
    ).toBeInTheDocument();
    expect(screen.getByAltText('Angels Landing ridge')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Arches details' }));

    expect(screen.getAllByAltText('Delicate Arch at sunrise')).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Save Arches' })).toHaveLength(
      2,
    );
  });

  test('a second tap before the first settles ends on the last tap, even when the server is slow', async () => {
    const server = new Set<string>();
    const gates: Array<() => void> = [];
    const gated = (apply: () => void) =>
      new Promise<void>((resolve) =>
        gates.push(() => {
          apply();
          resolve();
        }),
      );
    const { add, remove } = renderExplore({
      list: jest.fn(async () => [...server]),
      add: jest.fn((id: string) => gated(() => server.add(id))),
      remove: jest.fn((id: string) => gated(() => server.delete(id))),
    });

    const heart = await heartFor('Arches');
    fireEvent.click(heart);
    await waitFor(() => expect(heart).toHaveAttribute('aria-pressed', 'true'));
    fireEvent.click(heart);
    await waitFor(() => expect(heart).toHaveAttribute('aria-pressed', 'false'));

    await act(async () => gates.shift()?.());
    await act(async () => {});
    expect(heart).toHaveAttribute('aria-pressed', 'false');

    await waitFor(() => expect(remove).toHaveBeenCalledWith('arches'));
    await act(async () => gates.shift()?.());
    await act(async () => {});

    expect(add).toHaveBeenCalledTimes(1);
    expect(heart).toHaveAttribute('aria-pressed', 'false');
  });

  test('when the list never loaded, a failed save leaves the Saved chip showing the load error', async () => {
    const down = httpError(503);
    renderExplore({
      list: jest.fn().mockRejectedValue(down),
      add: jest.fn().mockRejectedValue(down),
    });

    fireEvent.click(await heartFor('Arches'));
    await screen.findByText("Couldn't save this park. Try again.");
    fireEvent.click(screen.getByRole('button', { name: 'Saved' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to load parks',
    );
    expect(screen.queryByText('No saved parks yet.')).not.toBeInTheDocument();
  });
});
