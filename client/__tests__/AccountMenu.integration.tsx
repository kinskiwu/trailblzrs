import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import App from '../src/App';
import { ApiProvider, type Apis } from '../src/api/ApiProvider';
import type { SessionUser } from '../src/api/AuthApi';
import AuthGate from '../src/components/AuthGate';
import { NearMeProvider } from '../src/contexts/NearMeContext';
import { TripDraftProvider } from '../src/contexts/TripDraftContext';
import { createQueryClient } from '../src/queries/createQueryClient';
import type { Trip } from '../src/types';
import { mockParks } from '../__mocks__/mockParks';
import { stubApis } from './support/stubApis';

jest.mock('../src/lib/sessionToken', () => ({
  newSessionToken: () => 'session-token',
}));
jest.mock('../src/components/TripMap', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('../src/components/ParksMap', () => ({
  __esModule: true,
  default: () => null,
}));

const ana: SessionUser = { userId: 'u1', name: 'Ana Wu', theme: 'system' };

const trip: Trip = {
  tripId: 'abc',
  isOwner: true,
  revision: 0,
  tripDetails: [],
  route: { days: [] },
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-02T00:00:00.000Z',
};

const axiosFailure = (status: number, code?: string) =>
  Object.assign(new Error('failed'), {
    isAxiosError: true,
    response: { status, data: { code } },
  });

const renderAt = (path: string, auth: Partial<Apis['auth']> = {}) => {
  const apis = stubApis({
    auth: { getSession: jest.fn().mockResolvedValue(ana), ...auth },
    parks: {
      getParks: jest.fn().mockResolvedValue({ parks: mockParks, pageCount: 1 }),
      getPins: jest.fn().mockResolvedValue([]),
    },
    trips: { getTrip: jest.fn().mockResolvedValue(trip) },
  });
  render(
    <QueryClientProvider
      client={createQueryClient({ queries: { retry: false } })}
    >
      <ApiProvider apis={apis}>
        <TripDraftProvider>
          <NearMeProvider>
            <MemoryRouter initialEntries={[path]}>
              <AuthGate>
                <App />
              </AuthGate>
            </MemoryRouter>
          </NearMeProvider>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );
};

const avatar = () => screen.findByRole('button', { name: 'Account' });

const openMenu = async () => {
  fireEvent.click(await avatar());
  return screen.getByRole('dialog', { name: 'Account' });
};

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('account menu', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-theme');
  });

  test.each([
    ['Explore list', '/'],
    ['Explore map', '/?view=map'],
    ['Plan', '/plan'],
    ['Trips', '/trips'],
    ['the itinerary', '/trips/abc'],
    ['Not found', '/nowhere'],
  ])('shows the avatar on %s', async (_page, path) => {
    renderAt(path);

    expect(await avatar()).toHaveTextContent('A');
    expect(screen.getAllByRole('button', { name: 'Account' })).toHaveLength(1);
  });

  test.each([
    ['ana', 5],
    ['ben', 0],
    ['chloe', 4],
  ])(
    'colours the header avatar and the menu top the same for %s',
    async (userId, index) => {
      renderAt('/', {
        getSession: jest
          .fn()
          .mockResolvedValue({ ...ana, userId, name: 'Sample User' }),
      });

      const header = await avatar();
      const sheet = await openMenu();
      const menuTop = within(sheet).getByTestId('account-avatar');

      expect(header.firstElementChild).toHaveStyle({
        background: `var(--avatar-${index})`,
        color: `var(--on-avatar-${index})`,
      });
      expect(menuTop).toHaveStyle({
        background: `var(--avatar-${index})`,
        color: `var(--on-avatar-${index})`,
      });
      expect(menuTop).toHaveTextContent('S');
    },
  );

  test('is absent when signed out', async () => {
    renderAt('/', { getSession: jest.fn().mockResolvedValue(null) });

    expect(await screen.findByText(/sign in/i)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Account' }),
    ).not.toBeInTheDocument();
  });

  test('lists name, appearance, change password and sign out in that order', async () => {
    renderAt('/');

    const sheet = await openMenu();

    const order = ['Ana Wu', 'Appearance', 'Change password', 'Sign out'].map(
      (text) => sheet.textContent?.indexOf(text),
    );
    expect(order).toEqual([...order].sort((a, b) => a! - b!));
    expect(order).not.toContain(-1);
    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked();
  });

  test('renaming updates the greeting and the initial without a reload', async () => {
    const updateName = jest.fn().mockResolvedValue(undefined);
    renderAt('/', { updateName });
    await openMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute(
      'maxlength',
      '60',
    );
    type('Name', 'Bea Wu');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(updateName).toHaveBeenCalledWith('Bea Wu'));
    expect(await screen.findByText('Where to, Bea?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Account' })).toHaveTextContent(
      'B',
    );
  });

  test('choosing Dark saves the theme and applies it at once', async () => {
    const updateTheme = jest.fn().mockResolvedValue(undefined);
    renderAt('/', { updateTheme });
    await openMenu();

    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));

    await waitFor(() => expect(updateTheme).toHaveBeenCalledWith('dark'));
    await waitFor(() =>
      expect(document.documentElement.dataset.theme).toBe('dark'),
    );
  });

  test('a theme that fails to save rolls back and says so', async () => {
    renderAt('/', {
      updateTheme: jest.fn().mockRejectedValue(axiosFailure(500)),
    });
    await openMenu();

    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't save the appearance. Try again.",
    );
    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked();
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  test.each([
    ['light', 'logo-light-96.png'],
    ['dark', 'logo-dark-96.png'],
  ] as const)('the Explore logo follows the %s theme', async (theme, file) => {
    renderAt('/', {
      getSession: jest.fn().mockResolvedValue({ ...ana, theme }),
    });

    expect(await screen.findByAltText('Roadies')).toHaveAttribute(
      'src',
      `/icons/${file}`,
    );
    expect(screen.getAllByRole('img', { name: 'Roadies' })).toHaveLength(1);
  });

  test('a saved theme applies when the session loads', async () => {
    renderAt('/', {
      getSession: jest.fn().mockResolvedValue({ ...ana, theme: 'light' }),
    });

    await avatar();

    expect(document.documentElement.dataset.theme).toBe('light');
  });

  test('change password saves and confirms', async () => {
    const changePassword = jest.fn().mockResolvedValue(undefined);
    renderAt('/', { changePassword });
    await openMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));
    type('Current password', 'old-password');
    type('New password', 'new-password');
    type('Confirm new password', 'new-password');
    fireEvent.click(screen.getByRole('button', { name: 'Save password' }));

    await waitFor(() =>
      expect(changePassword).toHaveBeenCalledWith(
        'old-password',
        'new-password',
      ),
    );
    expect(await screen.findByText('Password changed.')).toBeInTheDocument();
  });

  test.each([
    {
      name: 'mismatched passwords',
      confirmation: 'different-one',
      failure: undefined,
      message: "The new passwords don't match.",
      calls: 0,
    },
    {
      name: 'a wrong current password',
      confirmation: 'new-password',
      failure: axiosFailure(400, 'INVALID_PASSWORD'),
      message: "That isn't your current password.",
      calls: 1,
    },
    {
      name: 'a new password the server finds too long',
      confirmation: 'new-password',
      failure: axiosFailure(400, 'PASSWORD_TOO_LONG'),
      message: 'Use at most 128 characters.',
      calls: 1,
    },
  ])('change password shows an error for $name', async (scenario) => {
    const changePassword = jest.fn().mockRejectedValue(scenario.failure);
    renderAt('/', { changePassword });
    await openMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));
    type('Current password', 'old-password');
    type('New password', 'new-password');
    type('Confirm new password', scenario.confirmation);
    fireEvent.click(screen.getByRole('button', { name: 'Save password' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      scenario.message,
    );
    expect(changePassword).toHaveBeenCalledTimes(scenario.calls);
    expect(screen.queryByText('Password changed.')).not.toBeInTheDocument();
  });

  test('sign out ends the session', async () => {
    const signOut = jest.fn().mockResolvedValue(undefined);
    renderAt('/', { signOut });
    await openMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    await waitFor(() => expect(signOut).toHaveBeenCalled());
    expect(await screen.findByText(/sign in/i)).toBeInTheDocument();
  });
});
