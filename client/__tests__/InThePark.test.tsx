import { render, screen, waitFor } from '@testing-library/react';
import {
  QueryClientProvider,
  onlineManager,
  type QueryClient,
} from '@tanstack/react-query';
import { ApiProvider } from '../src/api/ApiProvider';
import InThePark from '../src/components/InThePark';
import type { ParkFacilities } from '../src/types';
import { newQueryClient, stubApis } from './support/stubApis';

const facilities = (
  overrides: Partial<ParkFacilities> = {},
): ParkFacilities => ({
  restrooms: [
    { id: 'r1', name: 'Valley Restroom', url: 'https://www.nps.gov/r1' },
    { id: 'r2', name: 'Meadow Restroom' },
  ],
  visitorCenters: [
    {
      id: 'v1',
      name: 'Valley Visitor Center',
      url: 'https://www.nps.gov/v1',
      lat: 37.7,
      lon: -119.6,
    },
    { id: 'v2', name: 'Far Visitor Center', lat: null, lon: null },
  ],
  checkedAt: '2026-12-10T08:00:00.000Z',
  stale: false,
  ...overrides,
});

const renderSection = (getFacilities: jest.Mock) => {
  const queryClient = newQueryClient();
  render(
    <QueryClientProvider client={queryClient}>
      <ApiProvider apis={stubApis({ parks: { getFacilities } })}>
        <InThePark parkId='yose' />
      </ApiProvider>
    </QueryClientProvider>,
  );
  return queryClient;
};

const settle = async (queryClient: QueryClient, getFacilities: jest.Mock) => {
  await waitFor(() => expect(getFacilities).toHaveBeenCalled());
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
};

beforeAll(() => {
  process.env.TZ = 'America/Los_Angeles';
});

afterAll(() => {
  delete process.env.TZ;
});

afterEach(() => onlineManager.setOnline(true));

describe('InThePark', () => {
  test('shows the nearest visitor center and the restrooms, linked when they have a URL', async () => {
    renderSection(jest.fn().mockResolvedValue(facilities()));

    expect(
      await screen.findByRole('heading', { name: 'In the park' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Valley Visitor Center' }),
    ).toHaveAttribute('href', 'https://www.nps.gov/v1');
    expect(
      screen.getByRole('link', { name: 'Valley Restroom' }),
    ).toHaveAttribute('href', 'https://www.nps.gov/r1');
    expect(screen.getByText('Meadow Restroom')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Meadow Restroom' })).toBeNull();
    expect(screen.queryByText('Far Visitor Center')).toBeNull();
    expect(screen.queryByText(/Checked/)).toBeNull();
  });

  test.each([
    {
      state: 'a stale copy shows the local date it was checked',
      getFacilities: () =>
        jest
          .fn()
          .mockResolvedValue(
            facilities({ stale: true, checkedAt: '2026-12-11T03:00:00.000Z' }),
          ),
      online: true,
      expected: 'Checked Thu 10 Dec',
    },
    {
      state: 'a failed request shows nothing',
      getFacilities: () => jest.fn().mockRejectedValue(new Error('down')),
      online: true,
      expected: undefined,
    },
    {
      state: 'offline with no data shows the offline line',
      getFacilities: () =>
        jest.fn().mockRejectedValue(new Error('Network Error')),
      online: false,
      expected: 'Open this trip online once to save park info.',
    },
  ])('$state', async ({ getFacilities, online, expected }) => {
    onlineManager.setOnline(online);
    const stub = getFacilities();

    const queryClient = renderSection(stub);
    await settle(queryClient, stub);

    if (expected) {
      expect(await screen.findByText(expected)).toBeInTheDocument();
    } else {
      expect(document.body).toHaveTextContent('');
    }
  });

  test.each([
    'http://www.nps.gov/v1',
    'javascript:alert(1)',
    'https://www.nps.gov.evil.example/v1',
    'https://evil.example/www.nps.gov',
  ])('renders %s as text with no link', async (url) => {
    renderSection(
      jest.fn().mockResolvedValue(
        facilities({
          restrooms: [],
          visitorCenters: [
            { id: 'v1', name: 'Valley Visitor Center', url, lat: 1, lon: 1 },
          ],
        }),
      ),
    );

    expect(
      await screen.findByText('Valley Visitor Center'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link')).toBeNull();
  });
});
