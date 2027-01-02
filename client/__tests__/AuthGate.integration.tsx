import type { ReactNode } from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import App from '../src/App';
import { ApiProvider, type Apis } from '../src/api/ApiProvider';
import type { SessionUser } from '../src/api/AuthApi';
import AuthGate from '../src/components/AuthGate';
import { NearMeProvider } from '../src/contexts/NearMeContext';
import {
  TripDraftProvider,
  useTripDraft,
} from '../src/contexts/TripDraftContext';
import { createQueryClient } from '../src/queries/createQueryClient';
import { useSession } from '../src/queries/auth';
import { useCreateTrip } from '../src/queries/trips';
import type { Trip } from '../src/types';
import { PHONE_QUERY } from '../src/lib/useMediaQuery';
import { mockParks } from '../__mocks__/mockParks';
import { stubApis } from './support/stubApis';

jest.mock('../src/lib/sessionToken', () => ({
  newSessionToken: () => 'session-token',
}));

jest.mock('../src/components/TripMap', () => {
  const { createElement } = jest.requireActual('react');
  return {
    __esModule: true,
    default: () => createElement('div', { 'data-testid': 'trip-map' }),
  };
});

const ADMIN_COPY = "Invite only. Reach out to your family's admin.";
const OFFLINE_NOTE =
  "You're offline. Anything you've opened before still works.";
const SERVER_NOTE =
  "Roadies can't be reached right now. Anything you've opened before still works.";
const SIGN_OUT_FAILED = "Couldn't sign out. Try again when you're online.";

const NO_FORECAST = {
  high: null,
  low: null,
  weather: null,
  windSpeed: null,
  humidity: null,
  precipitationChance: null,
  icon: null,
};

const ana: SessionUser = { userId: 'u1', name: 'Ana Wu', theme: 'system' };
const ben: SessionUser = { userId: 'u2', name: 'Ben Wu', theme: 'system' };

const axiosFailure = (message: string, response?: { status: number }) =>
  Object.assign(new Error(message), { isAxiosError: true, response });
const networkError = () => axiosFailure('Network Error');
const serverError = () => axiosFailure('Service Unavailable', { status: 503 });
const unauthorized = () => axiosFailure('Unauthorized', { status: 401 });
const tooManyRequests = () =>
  axiosFailure('Too Many Requests', { status: 429 });

const sharedTrip: Trip = {
  tripId: 'abc',
  isOwner: true,
  revision: 0,
  tripDetails: [
    {
      date: '2026-12-10',
      parkDetails: [
        {
          parkId: 'a',
          parkName: 'Park a',
          state: 'CA',
          npsLink: 'https://www.nps.gov/a',
          directions: 'https://www.nps.gov/a/directions',
        },
      ],
      forecastDetails: [],
    },
  ],
  route: { days: [{ date: '2026-12-10', parkIds: ['a'] }] },
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-02T00:00:00.000Z',
};

const authApis = (
  auth: Partial<Apis['auth']>,
  trips: Partial<Apis['trips']> = {},
): Apis =>
  stubApis({
    forecast: { getForecast: jest.fn().mockResolvedValue(NO_FORECAST) },
    auth: {
      getSession: jest.fn().mockResolvedValue(ana),
      signIn: jest.fn().mockResolvedValue(ana),
      signOut: jest.fn().mockResolvedValue(undefined),
      ...auth,
    },
    parks: {
      getParks: jest.fn().mockResolvedValue({ parks: mockParks, pageCount: 1 }),
    },
    trips: {
      getTrip: jest.fn().mockResolvedValue(sharedTrip),
      getTripRoute: jest.fn().mockRejectedValue(new Error('no live route')),
      ...trips,
    },
  });

const DraftProbe = () => {
  const draft = useTripDraft();
  const create = useCreateTrip();
  return (
    <div>
      <p data-testid='draft'>{draft.pickedParkIds.length} parks</p>
      <button
        type='button'
        onClick={() => {
          draft.addPick('a');
          draft.addPick('b');
        }}
      >
        fill draft
      </button>
      <button
        type='button'
        onClick={() => create.mutate(draft.pickedParkIds)}
      >
        save draft
      </button>
    </div>
  );
};

const DraftRecorder = ({ renders }: { renders: string[] }) => {
  const { data: user } = useSession();
  const { pickedParkIds } = useTripDraft();
  renders.push(`${user?.userId}:${pickedParkIds.length}`);
  return null;
};

const renderAt = (path: string, apis: Apis, insideGate: ReactNode = null) => {
  const queryClient = createQueryClient({ queries: { retry: false } });
  render(
    <QueryClientProvider client={queryClient}>
      <ApiProvider apis={apis}>
        <TripDraftProvider>
          <NearMeProvider>
            <DraftProbe />
            <MemoryRouter initialEntries={[path]}>
              <AuthGate>
                {insideGate}
                <App />
              </AuthGate>
            </MemoryRouter>
          </NearMeProvider>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );
  return queryClient;
};

// jsdom keeps inert content in the accessibility tree, so a sheet scopes the queries to itself.
const signInAs = (
  email: string,
  scope: Pick<typeof screen, 'getByLabelText' | 'getByRole'> = screen,
) => {
  fireEvent.change(scope.getByLabelText('Email'), {
    target: { value: email },
  });
  fireEvent.change(scope.getByLabelText('Password'), {
    target: { value: 'not-a-real-password' },
  });
  fireEvent.click(scope.getByRole('button', { name: 'Sign in' }));
};

const signOut = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Account' }));
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
};

const draftText = () => screen.getByTestId('draft').textContent;

const stubCacheStorage = () => {
  const cacheStorage = { delete: jest.fn().mockResolvedValue(true) };
  Object.defineProperty(globalThis, 'caches', {
    value: cacheStorage,
    configurable: true,
  });
  return cacheStorage;
};

const wideMatchMedia = window.matchMedia;

const STANDALONE_QUERY = '(display-mode: standalone)';

const stubPhone = ({ standalone = false } = {}) => {
  let phone = true;
  const listeners = new Set<() => void>();
  window.matchMedia = ((query: string) => ({
    matches:
      (query === PHONE_QUERY && phone) ||
      (query === STANDALONE_QUERY && standalone),
    media: query,
    addEventListener: (_: string, listener: () => void) =>
      listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) =>
      listeners.delete(listener),
  })) as unknown as typeof window.matchMedia;
  return (matches: boolean) => {
    phone = matches;
    act(() => listeners.forEach((listener) => listener()));
  };
};

afterEach(() => {
  window.matchMedia = wideMatchMedia;
  onlineManager.setOnline(true);
  Reflect.deleteProperty(globalThis, 'caches');
});

describe('AuthGate', () => {
  test('signed out shows the sign-in page with the admin copy and no sign-up link', async () => {
    renderAt(
      '/trips',
      authApis({ getSession: jest.fn().mockResolvedValue(null) }),
    );

    expect(
      await screen.findByRole('button', { name: 'Sign in' }),
    ).toBeInTheDocument();
    expect(screen.getByText(ADMIN_COPY)).toBeInTheDocument();
    expect(screen.queryByText(/sign up|create account/i)).toBeNull();
  });

  test('signed out shows the landing page: name, welcome, stops and credit', async () => {
    renderAt(
      '/trips',
      authApis({ getSession: jest.fn().mockResolvedValue(null) }),
    );

    expect(
      await screen.findByRole('heading', { name: 'Roadies' }),
    ).toBeInTheDocument();
    for (const name of [
      'Welcome back',
      'Try a Utah loop',
      'Read a park before you pick it',
      'Keep every trip',
    ])
      expect(screen.getByRole('heading', { name })).toBeInTheDocument();
    for (const name of ['Tamagotchi', 'Nami', 'Maki']) {
      expect(screen.getByRole('img', { name })).toBeInTheDocument();
      expect(screen.queryByText(name)).not.toBeInTheDocument();
    }
    expect(screen.getByRole('link', { name: 'Kinski Wu' })).toHaveAttribute(
      'href',
      'https://github.com/kinskiwu',
    );
  });

  test('the demo chips change the sample trip and an empty pick asks for a park', async () => {
    renderAt(
      '/trips',
      authApis({ getSession: jest.fn().mockResolvedValue(null) }),
    );
    const miles = await screen.findByTestId('demo-miles');
    const before = miles.textContent;

    fireEvent.click(screen.getByRole('button', { name: 'Arches' }));
    expect(screen.getByTestId('demo-miles').textContent).not.toBe(before);

    fireEvent.click(screen.getByRole('button', { name: 'Capitol Reef' }));
    fireEvent.click(screen.getByRole('button', { name: 'Bryce Canyon' }));
    expect(screen.getByText('Pick a park to start')).toBeInTheDocument();
  });

  test('a network error renders the trips page with the offline note', async () => {
    renderAt(
      '/trips',
      authApis({ getSession: jest.fn().mockRejectedValue(networkError()) }),
    );

    expect(
      await screen.findByRole('heading', { name: 'My trips' }),
    ).toBeInTheDocument();
    expect(screen.getByText(OFFLINE_NOTE)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
  });

  test('a session check that times out renders the app, not a spinner or sign-in', async () => {
    const timeout = Object.assign(axiosFailure('timeout of 4000ms exceeded'), {
      code: 'ECONNABORTED',
    });
    renderAt(
      '/trips',
      authApis({ getSession: jest.fn().mockRejectedValue(timeout) }),
    );

    expect(
      await screen.findByRole('heading', { name: 'My trips' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
  });

  test.each([
    {
      failure: 'wrong credentials',
      error: unauthorized,
      message: "That email and password don't match.",
    },
    {
      failure: 'too many tries',
      error: tooManyRequests,
      message: 'Too many tries. Wait a few seconds, then try again.',
    },
    {
      failure: 'a server error',
      error: serverError,
      message: "Couldn't sign in. Try again in a moment.",
    },
    {
      failure: 'a network failure',
      error: networkError,
      message: "Couldn't reach Roadies. Check your connection and try again.",
    },
  ])(
    'a sign-in refused for $failure says so and stays on sign-in',
    async ({ error, message }) => {
      renderAt(
        '/trips',
        authApis({
          getSession: jest.fn().mockResolvedValue(null),
          signIn: jest.fn().mockRejectedValue(error()),
        }),
      );
      await screen.findByRole('button', { name: 'Sign in' });

      signInAs('ana@example.com');

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
    },
  );

  test('an unknown page says so, takes the heading focus and links home', async () => {
    renderAt('/no-such-page', authApis({}));
    const heading = await screen.findByRole('heading', {
      name: "We can't find that page.",
    });
    const backLink = screen.getByRole('link', { name: 'Go home' });

    expect(heading).toHaveFocus();
    expect(
      heading.parentElement?.querySelector('[data-cat="lost"]'),
    ).toBeInTheDocument();
    expect(document.title).toMatch(/^Page not found/);

    expect(backLink).toHaveAttribute('href', '/');

    fireEvent.click(backLink);

    expect(
      await screen.findByRole('link', { name: 'Explore', current: 'page' }),
    ).toHaveAttribute('href', '/');
  });

  test('signing in renders the app at the top', async () => {
    const scrollTo = jest
      .spyOn(window, 'scrollTo')
      .mockImplementation(() => {});
    const apis = authApis({ getSession: jest.fn().mockResolvedValue(null) });
    renderAt('/trips', apis);
    await screen.findByRole('button', { name: 'Sign in' });

    signInAs('ana@example.com');

    expect(
      await screen.findByRole('heading', { name: 'My trips' }),
    ).toBeInTheDocument();
    expect(apis.auth.signIn).toHaveBeenCalledWith(
      'ana@example.com',
      'not-a-real-password',
    );
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    scrollTo.mockRestore();
  });

  test('signing in on a shared trip link opens that trip, with the URL unchanged', async () => {
    const apis = authApis({ getSession: jest.fn().mockResolvedValue(null) });
    renderAt('/trips/abc', apis);
    await screen.findByRole('button', { name: 'Sign in' });
    expect(apis.trips.getTrip).not.toHaveBeenCalled();

    signInAs('ana@example.com');

    expect(await screen.findByText('Park a')).toBeInTheDocument();
    expect(apis.trips.getTrip).toHaveBeenCalledWith('abc');
  });

  test('a 401 on save shows sign-in, and the draft survives signing in again', async () => {
    const apis = authApis(
      { signIn: jest.fn().mockResolvedValue(ana) },
      { createTrip: jest.fn().mockRejectedValue(unauthorized()) },
    );
    renderAt('/trips', apis);
    await screen.findByRole('heading', { name: 'My trips' });
    fireEvent.click(screen.getByRole('button', { name: 'fill draft' }));

    fireEvent.click(screen.getByRole('button', { name: 'save draft' }));
    await screen.findByRole('button', { name: 'Sign in' });
    signInAs('ana@example.com');

    await screen.findByRole('heading', { name: 'My trips' });
    expect(draftText()).toBe('2 parks');
  });

  test('a different user signing in after a 401 starts with an empty draft', async () => {
    const apis = authApis(
      { signIn: jest.fn().mockResolvedValue(ben) },
      { createTrip: jest.fn().mockRejectedValue(unauthorized()) },
    );
    renderAt('/trips', apis);
    await screen.findByRole('heading', { name: 'My trips' });
    fireEvent.click(screen.getByRole('button', { name: 'fill draft' }));
    fireEvent.click(screen.getByRole('button', { name: 'save draft' }));
    await screen.findByRole('button', { name: 'Sign in' });

    signInAs('ben@example.com');

    await screen.findByRole('heading', { name: 'My trips' });
    await waitFor(() => expect(draftText()).toBe('0 parks'));
  });

  test('a 401 on any query leaves only the session query in the cache', async () => {
    const queryClient = renderAt(
      '/trips',
      authApis({}, { listTrips: jest.fn().mockRejectedValue(unauthorized()) }),
    );

    await screen.findByRole('button', { name: 'Sign in' });

    expect(
      queryClient
        .getQueryCache()
        .getAll()
        .map((query) => query.queryKey),
    ).toEqual([['session']]);
  });

  test('signing out deletes the offline caches, empties the draft and shows sign-in', async () => {
    const cacheStorage = stubCacheStorage();
    const apis = authApis({});
    renderAt('/trips', apis);
    await screen.findByRole('heading', { name: 'My trips' });
    fireEvent.click(screen.getByRole('button', { name: 'fill draft' }));
    expect(draftText()).toBe('2 parks');

    await signOut();

    expect(
      await screen.findByRole('button', { name: 'Sign in' }),
    ).toBeInTheDocument();
    expect(apis.auth.signOut).toHaveBeenCalledTimes(1);
    expect(cacheStorage.delete.mock.calls.map(([name]) => name).sort()).toEqual(
      ['export-calendar', 'nps-images', 'park-facilities', 'trips'],
    );
    expect(draftText()).toBe('0 parks');
  });

  test('a failed sign-out says so and clears nothing', async () => {
    const cacheStorage = stubCacheStorage();
    renderAt(
      '/trips',
      authApis({ signOut: jest.fn().mockRejectedValue(networkError()) }),
    );
    await screen.findByRole('heading', { name: 'My trips' });
    fireEvent.click(screen.getByRole('button', { name: 'fill draft' }));

    await signOut();

    expect(await screen.findByText(SIGN_OUT_FAILED)).toBeInTheDocument();
    expect(cacheStorage.delete).not.toHaveBeenCalled();
    expect(draftText()).toBe('2 parks');
    expect(
      within(screen.getByRole('dialog')).getByText('Ana Wu'),
    ).toBeInTheDocument();
  });

  test('a session check that fails offline is asked once, not on every remount', async () => {
    const getSession = jest
      .fn()
      .mockImplementation(
        () =>
          new Promise((_, reject) =>
            setTimeout(() => reject(networkError()), 30),
          ),
      );
    renderAt('/trips', authApis({ getSession }));
    await screen.findByRole('heading', { name: 'My trips' });

    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(getSession).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('heading', { name: 'My trips' }),
    ).toBeInTheDocument();
  });

  test('signing out while offline shows the failure instead of waiting', async () => {
    const apis = authApis({
      signOut: jest.fn().mockRejectedValue(networkError()),
    });
    renderAt('/trips', apis);
    await screen.findByRole('heading', { name: 'My trips' });
    onlineManager.setOnline(false);

    await signOut();

    expect(await screen.findByText(SIGN_OUT_FAILED)).toBeInTheDocument();
    expect(apis.auth.signOut).toHaveBeenCalledTimes(1);
  });

  test('signing in while offline shows the failure instead of waiting', async () => {
    const apis = authApis({
      getSession: jest.fn().mockResolvedValue(null),
      signIn: jest.fn().mockRejectedValue(networkError()),
    });
    renderAt('/trips', apis);
    await screen.findByRole('button', { name: 'Sign in' });
    onlineManager.setOnline(false);

    signInAs('ana@example.com');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't reach Roadies. Check your connection and try again.",
    );
  });

  test('a different user never renders with the previous user draft', async () => {
    const renders: string[] = [];
    renderAt(
      '/trips',
      authApis(
        { signIn: jest.fn().mockResolvedValue(ben) },
        { createTrip: jest.fn().mockRejectedValue(unauthorized()) },
      ),
      <DraftRecorder renders={renders} />,
    );
    await screen.findByRole('heading', { name: 'My trips' });
    fireEvent.click(screen.getByRole('button', { name: 'fill draft' }));
    fireEvent.click(screen.getByRole('button', { name: 'save draft' }));
    await screen.findByRole('button', { name: 'Sign in' });

    signInAs('ben@example.com');

    await waitFor(() => expect(renders).toContain('u2:0'));
    expect(renders).not.toContain('u2:2');
  });

  test('sign-in keeps no password in the mutation cache', async () => {
    const queryClient = renderAt(
      '/trips',
      authApis({ getSession: jest.fn().mockResolvedValue(null) }),
    );
    await screen.findByRole('button', { name: 'Sign in' });

    signInAs('ana@example.com');

    await screen.findByRole('heading', { name: 'My trips' });
    await waitFor(() =>
      expect(queryClient.getMutationCache().getAll()).toHaveLength(0),
    );
  });

  test('a 5xx from the session check shows the server note, not sign-in', async () => {
    renderAt(
      '/trips',
      authApis({ getSession: jest.fn().mockRejectedValue(serverError()) }),
    );

    expect(
      await screen.findByRole('heading', { name: 'My trips' }),
    ).toBeInTheDocument();
    expect(screen.getByText(SERVER_NOTE)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
  });

  test.each(['/', '/saved'])(
    'starting offline on %s shows the offline note',
    async (path) => {
      onlineManager.setOnline(false);
      renderAt(
        path,
        authApis({ getSession: jest.fn().mockRejectedValue(networkError()) }),
      );

      expect(await screen.findByText(OFFLINE_NOTE)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
    },
  );

  test.each([
    ['offline', true, networkError, OFFLINE_NOTE],
    ['a 503 on the session and on parks', false, serverError, SERVER_NOTE],
  ])(
    'with nothing saved and %s, the banner says why once and the page says nothing is saved',
    async (_label, goOffline, failure, note) => {
      if (goOffline) onlineManager.setOnline(false);
      const apis = authApis({
        getSession: jest.fn().mockRejectedValue(failure()),
      });
      apis.parks.getParks = jest.fn().mockRejectedValue(failure());
      renderAt('/', apis);

      expect(
        await screen.findByText('Not saved on this phone yet'),
      ).toBeVisible();
      expect(screen.getByText('Connect to load parks.')).toBeVisible();
      expect(screen.getAllByText(note)).toHaveLength(1);
      expect(
        screen.queryByText(/won't load right now|failed to load/i),
      ).toBeNull();
    },
  );

  test('starting offline on /trips shows the offline note once', async () => {
    onlineManager.setOnline(false);
    renderAt(
      '/trips',
      authApis({ getSession: jest.fn().mockRejectedValue(networkError()) }),
    );

    await screen.findByText('Your first trip starts with a park.');

    expect(screen.getAllByText(OFFLINE_NOTE)).toHaveLength(1);
  });

  test('a different user signing in clears the offline caches before showing data', async () => {
    const cacheStorage = stubCacheStorage();
    renderAt(
      '/trips',
      authApis({
        getSession: jest.fn().mockResolvedValue(null),
        signIn: jest.fn().mockResolvedValueOnce(ana).mockResolvedValueOnce(ben),
      }),
    );
    await screen.findByRole('button', { name: 'Sign in' });
    signInAs('ana@example.com');
    await signOut();
    await screen.findByRole('button', { name: 'Sign in' });
    cacheStorage.delete.mockClear();

    signInAs('ben@example.com');

    await screen.findByRole('heading', { name: 'Where to, Ben?' });
    expect(cacheStorage.delete.mock.calls.map(([name]) => name).sort()).toEqual(
      ['export-calendar', 'nps-images', 'park-facilities', 'trips'],
    );
  });

  test.each([
    {
      check: 'answers that nobody is signed in',
      getSession: () => jest.fn().mockResolvedValue(null),
      landsOn: () => screen.findByRole('button', { name: 'Sign in' }),
      deleted: ['export-calendar', 'nps-images', 'park-facilities', 'trips'],
    },
    {
      check: 'cannot reach the server',
      getSession: () => jest.fn().mockRejectedValue(networkError()),
      landsOn: () => screen.findByText(OFFLINE_NOTE),
      deleted: [],
    },
  ])(
    'opening the app when the session check $check deletes the caches $deleted',
    async ({ getSession, landsOn, deleted }) => {
      const cacheStorage = stubCacheStorage();
      renderAt('/trips', authApis({ getSession: getSession() }));

      await landsOn();

      expect(
        cacheStorage.delete.mock.calls.map(([name]) => name).sort(),
      ).toEqual(deleted);
    },
  );

  test('a session that first answers after an offline start clears the caches and the query cache', async () => {
    const cacheStorage = stubCacheStorage();
    const getSession = jest
      .fn()
      .mockRejectedValueOnce(networkError())
      .mockResolvedValue(ben);
    const queryClient = renderAt('/trips', authApis({ getSession }));
    await screen.findByText(OFFLINE_NOTE);
    queryClient.setQueryData(['trips-of-the-last-user'], ['t1']);
    expect(cacheStorage.delete).not.toHaveBeenCalled();

    await queryClient.refetchQueries({ queryKey: ['session'] });

    await screen.findByRole('heading', { name: 'My trips' });
    await waitFor(() =>
      expect(queryClient.getQueryData(['trips-of-the-last-user'])).toBe(
        undefined,
      ),
    );
    expect(cacheStorage.delete.mock.calls.map(([name]) => name).sort()).toEqual(
      ['export-calendar', 'nps-images', 'park-facilities', 'trips'],
    );
    expect(screen.queryByText(OFFLINE_NOTE)).toBeNull();
  });

  test('an offline start that later finds nobody signed in deletes the caches', async () => {
    const cacheStorage = stubCacheStorage();
    const getSession = jest
      .fn()
      .mockRejectedValueOnce(networkError())
      .mockResolvedValue(null);
    const queryClient = renderAt('/trips', authApis({ getSession }));
    await screen.findByText(OFFLINE_NOTE);

    await queryClient.refetchQueries({ queryKey: ['session'] });

    await screen.findByRole('button', { name: 'Sign in' });
    expect(cacheStorage.delete.mock.calls.map(([name]) => name).sort()).toEqual(
      ['export-calendar', 'nps-images', 'park-facilities', 'trips'],
    );
  });

  test('a 401 on a mutation clears the offline caches', async () => {
    const cacheStorage = stubCacheStorage();
    renderAt(
      '/trips',
      authApis({}, { createTrip: jest.fn().mockRejectedValue(unauthorized()) }),
    );
    await screen.findByRole('heading', { name: 'My trips' });
    fireEvent.click(screen.getByRole('button', { name: 'fill draft' }));

    fireEvent.click(screen.getByRole('button', { name: 'save draft' }));

    await screen.findByRole('button', { name: 'Sign in' });
    await waitFor(() =>
      expect(
        cacheStorage.delete.mock.calls.map(([name]) => name).sort(),
      ).toEqual(['export-calendar', 'nps-images', 'park-facilities', 'trips']),
    );
    expect(draftText()).toBe('2 parks');
  });

  test('a cold sign-in, with no known last user, clears the offline caches before showing data', async () => {
    const cacheStorage = stubCacheStorage();
    renderAt(
      '/trips',
      authApis({ getSession: jest.fn().mockResolvedValue(null) }),
    );
    await screen.findByRole('button', { name: 'Sign in' });

    cacheStorage.delete.mockClear();

    signInAs('ben@example.com');

    await screen.findByRole('heading', { name: 'My trips' });
    expect(cacheStorage.delete.mock.calls.map(([name]) => name).sort()).toEqual(
      ['export-calendar', 'nps-images', 'park-facilities', 'trips'],
    );
  });

  test('a cold sign-in clears the query cache', async () => {
    stubCacheStorage();
    const queryClient = renderAt(
      '/trips',
      authApis({ getSession: jest.fn().mockResolvedValue(null) }),
    );
    await screen.findByRole('button', { name: 'Sign in' });
    queryClient.setQueryData(['trips-of-the-last-user'], ['t1']);

    signInAs('ben@example.com');

    await screen.findByRole('heading', { name: 'My trips' });
    expect(queryClient.getQueryData(['trips-of-the-last-user'])).toBe(
      undefined,
    );
  });

  test('signing in goes on when clearing the caches rejects', async () => {
    const cacheStorage = stubCacheStorage();
    cacheStorage.delete.mockRejectedValue(new Error('quota'));
    renderAt(
      '/trips',
      authApis({ getSession: jest.fn().mockResolvedValue(null) }),
    );
    await screen.findByRole('button', { name: 'Sign in' });

    signInAs('ben@example.com');

    expect(
      await screen.findByRole('heading', { name: 'My trips' }),
    ).toBeInTheDocument();
  });

  test('signing in goes on after the timeout when clearing the caches never settles', async () => {
    const cacheStorage = stubCacheStorage();
    cacheStorage.delete.mockReturnValue(new Promise(() => {}));
    renderAt(
      '/trips',
      authApis({ getSession: jest.fn().mockResolvedValue(null) }),
    );
    await screen.findByRole('button', { name: 'Sign in' });

    signInAs('ben@example.com');
    await act(() => jest.advanceTimersByTimeAsync(10_000));

    expect(
      await screen.findByRole('heading', { name: 'My trips' }),
    ).toBeInTheDocument();
  });

  describe('on a phone', () => {
    const signedOut = (signIn?: jest.Mock) =>
      authApis({
        getSession: jest.fn().mockResolvedValue(null),
        ...(signIn && { signIn }),
      });

    test('the one sign-in button opens the sheet, and Escape closes it and returns focus', async () => {
      stubPhone();
      renderAt('/', signedOut());
      const opener = await screen.findByRole('button', { name: 'Sign in' });
      expect(screen.queryByRole('dialog')).toBeNull();
      opener.focus();

      fireEvent.click(opener);

      const sheet = screen.getByRole('dialog', { name: 'Welcome back' });
      expect(within(sheet).getByLabelText('Email')).toBeInTheDocument();
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(opener).toHaveFocus();
    });

    const tapSignIn = async () => {
      fireEvent.click(await screen.findByRole('button', { name: 'Sign in' }));
      return screen.getByRole('dialog', { name: 'Welcome back' });
    };

    test('a shared trip link loads with the sheet closed, and signing in shows the trip', async () => {
      stubPhone();
      const apis = signedOut();
      renderAt('/trips/abc', apis);
      await screen.findByRole('button', { name: 'Sign in' });
      expect(screen.queryByRole('dialog')).toBeNull();

      const sheet = await tapSignIn();
      signInAs('ana@example.com', within(sheet));

      expect(await screen.findByText('Park a')).toBeInTheDocument();
      expect(apis.trips.getTrip).toHaveBeenCalledWith('abc');
    });

    test('the installed app loads with the sheet closed', async () => {
      stubPhone({ standalone: true });
      renderAt('/', signedOut());

      await screen.findByRole('button', { name: 'Sign in' });

      expect(screen.queryByRole('dialog')).toBeNull();
    });

    test('signing out from another path lands on the page with the sheet closed', async () => {
      stubPhone();
      renderAt('/trips', authApis({}));
      await screen.findByRole('heading', { name: 'My trips' });

      await signOut();

      await screen.findByRole('button', { name: 'Sign in' });
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    test('a refused sign-in shows the error inside the sheet, which stays open', async () => {
      stubPhone();
      renderAt(
        '/trips/abc',
        signedOut(jest.fn().mockRejectedValue(unauthorized())),
      );
      const sheet = await tapSignIn();

      signInAs('ana@example.com', within(sheet));

      expect(await within(sheet).findByRole('alert')).toHaveTextContent(
        "That email and password don't match.",
      );
      expect(screen.getByRole('dialog')).toBe(sheet);
    });

    test('widening past a phone closes the sheet and shows the card form', async () => {
      const setPhone = stubPhone();
      renderAt('/trips/abc', signedOut());
      await tapSignIn();

      setPhone(false);

      expect(screen.queryByRole('dialog')).toBeNull();
      expect(screen.getAllByLabelText('Email')).toHaveLength(1);
      expect(
        screen.getByRole('heading', { name: 'Welcome back' }),
      ).toBeVisible();
      expect(document.title).toBe('Roadies');

      setPhone(true);

      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });
});
