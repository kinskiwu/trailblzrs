import { render, screen } from '@testing-library/react';
import { QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { ApiProvider } from '../src/api/ApiProvider';
import InThePark from '../src/components/InThePark';
import type { ParkFacilities } from '../src/types';
import { newQueryClient, stubApis } from './support/stubApis';

const NPS_LINK = 'https://www.nps.gov/yose/index.htm';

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

const renderSection = (getFacilities: jest.Mock) =>
  render(
    <QueryClientProvider client={newQueryClient()}>
      <ApiProvider apis={stubApis({ parks: { getFacilities } })}>
        <InThePark
          parkId='yose'
          npsLink={NPS_LINK}
        />
      </ApiProvider>
    </QueryClientProvider>,
  );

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
      state: 'stale',
      getFacilities: () =>
        jest.fn().mockResolvedValue(facilities({ stale: true })),
      online: true,
      expected: 'Checked Thu 10 Dec',
    },
    {
      state: 'failed',
      getFacilities: () => jest.fn().mockRejectedValue(new Error('down')),
      online: true,
      expected: 'NPS website',
    },
    {
      state: 'offline with no data',
      getFacilities: () => jest.fn(),
      online: false,
      expected: 'Open this trip online once to save park info.',
    },
  ])(
    '$state shows "$expected"',
    async ({ getFacilities, online, expected }) => {
      onlineManager.setOnline(online);

      renderSection(getFacilities());

      expect(await screen.findByText(expected)).toBeInTheDocument();
      if (expected === 'NPS website') {
        expect(screen.getByRole('link', { name: expected })).toHaveAttribute(
          'href',
          NPS_LINK,
        );
        expect(
          screen.queryByRole('heading', { name: 'In the park' }),
        ).toBeNull();
      }
    },
  );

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
