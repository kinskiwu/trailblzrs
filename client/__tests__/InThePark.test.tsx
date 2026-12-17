import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  QueryClientProvider,
  onlineManager,
  type QueryClient,
} from '@tanstack/react-query';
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
  fuelInside: 'unknown',
  campgrounds: [],
  campgroundsSyncedAt: '2026-12-09T08:00:00.000Z',
  ...overrides,
});

const renderSection = (getFacilities: jest.Mock) => {
  const queryClient = newQueryClient();
  render(
    <QueryClientProvider client={queryClient}>
      <ApiProvider apis={stubApis({ parks: { getFacilities } })}>
        <InThePark
          parkId='yose'
          npsLink={NPS_LINK}
        />
      </ApiProvider>
    </QueryClientProvider>,
  );
  return queryClient;
};

const settle = async (queryClient: QueryClient, getFacilities: jest.Mock) => {
  await waitFor(() => expect(getFacilities).toHaveBeenCalled());
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
};

afterEach(() => onlineManager.setOnline(true));

describe('InThePark', () => {
  test('shows the nearest visitor center, and the restrooms as a closed group that opens on tap', async () => {
    renderSection(jest.fn().mockResolvedValue(facilities()));

    expect(
      await screen.findByRole('heading', { name: 'In the park' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Valley Visitor Center' }),
    ).toHaveAttribute('href', 'https://www.nps.gov/v1');
    expect(screen.getByText('Restrooms (2)')).toBeInTheDocument();
    expect(screen.getByText('Valley Restroom')).not.toBeVisible();

    fireEvent.click(screen.getByText('Restrooms (2)'));

    expect(
      screen.getByRole('link', { name: 'Valley Restroom' }),
    ).toHaveAttribute('href', 'https://www.nps.gov/r1');
    expect(screen.getByText('Meadow Restroom')).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Meadow Restroom' })).toBeNull();
    expect(screen.queryByText('Far Visitor Center')).toBeNull();
    expect(screen.queryByText(/Checked/)).toBeNull();
  });

  test.each([
    {
      state: 'a stale copy shows the local date it was checked',
      getFacilities: () =>
        jest.fn().mockResolvedValue(
          facilities({
            stale: true,
            checkedAt: new Date(2026, 11, 10, 22).toISOString(),
          }),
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
    {
      fuel: { fuelInside: 'yes' as const },
      note: 'Fuel inside the park',
    },
    {
      fuel: {
        fuelInside: 'yes' as const,
        restrooms: [],
        visitorCenters: [],
      },
      note: 'Fuel inside the park',
      list: false,
    },
    {
      fuel: { fuelInside: 'no' as const, nearestTown: 'Springdale' },
      note: 'No fuel inside the park. Fill up in Springdale.',
    },
    { fuel: { fuelInside: 'unknown' as const }, note: undefined },
  ])('fuel $fuel shows $note', async ({ fuel, note, list = true }) => {
    renderSection(jest.fn().mockResolvedValue(facilities(fuel)));

    await screen.findByRole('heading', { name: 'In the park' });

    if (note) {
      expect(screen.getByRole('link', { name: note })).toHaveAttribute(
        'href',
        NPS_LINK,
      );
    } else {
      expect(screen.queryByText(/fuel/i)).toBeNull();
    }
    expect(screen.queryByText(/Gas available/i)).toBeNull();
    expect(!!document.querySelector('dl')).toBe(list);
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

  test.each([
    {
      state: 'an untrusted booking link renders no button',
      campgrounds: [
        {
          id: 'c1',
          name: 'Upper Pines',
          sites: 238,
          toilets: ['Flush Toilets - year round'],
          showers: ['None'],
          water: ['Yes - year round'],
          cell: 'No',
          reservationUrl: 'https://www.recreation.gov.evil.example/book',
        },
      ],
      campgroundsSyncedAt: '2026-12-09T08:00:00.000Z',
      shown: ['Upper Pines', '238', 'Flush Toilets - year round', 'None'],
      hidden: [
        /Book on Recreation\.gov/,
        /not loaded yet/,
        /no nps campgrounds/i,
      ],
    },
    {
      state: 'a park never synced is not shown as having no campgrounds',
      campgrounds: [],
      campgroundsSyncedAt: null,
      shown: ['Campsite info not loaded yet'],
      hidden: [/no nps campgrounds/i],
    },
    {
      state: 'a trusted Recreation.gov link renders the booking button',
      campgrounds: [
        {
          id: 'c1',
          name: 'Upper Pines',
          sites: null,
          toilets: [],
          showers: [],
          water: [],
          cell: null,
          reservationUrl:
            'https://www.recreation.gov/camping/campgrounds/232447',
        },
      ],
      campgroundsSyncedAt: '2026-12-09T08:00:00.000Z',
      shown: ['Upper Pines'],
      hidden: [],
      link: {
        name: 'Book on Recreation.gov',
        href: 'https://www.recreation.gov/camping/campgrounds/232447',
      },
    },
    {
      state: 'a trusted nps.gov link renders a reservation info button',
      campgrounds: [
        {
          id: 'c1',
          name: 'Upper Pines',
          sites: null,
          toilets: [],
          showers: [],
          water: [],
          cell: null,
          reservationUrl: 'https://www.nps.gov/yose/upper-pines.htm',
        },
      ],
      campgroundsSyncedAt: '2026-12-09T08:00:00.000Z',
      shown: ['Upper Pines'],
      hidden: [/Book on Recreation\.gov/],
      link: {
        name: 'Reservation info',
        href: 'https://www.nps.gov/yose/upper-pines.htm',
      },
    },
  ])(
    '$state',
    async ({ campgrounds, campgroundsSyncedAt, shown, hidden, link }) => {
      renderSection(
        jest
          .fn()
          .mockResolvedValue(facilities({ campgrounds, campgroundsSyncedAt })),
      );

      await screen.findByRole('heading', { name: 'Camp here' });

      shown.forEach((text) =>
        expect(screen.getByText(text, { exact: false })).toBeInTheDocument(),
      );
      hidden.forEach((text) => expect(screen.queryByText(text)).toBeNull());
      campgrounds.forEach(({ name }) =>
        expect(
          screen.getByRole('heading', { level: 5, name }),
        ).toBeInTheDocument(),
      );
      const links = screen
        .queryAllByRole('link')
        .filter((anchor) => /^(Book|Reservation)/.test(anchor.textContent!));
      if (link) {
        expect(links).toHaveLength(1);
        expect(links[0]).toHaveAttribute('href', link.href);
        expect(links[0]).toHaveAccessibleName(link.name);
      } else {
        expect(links).toHaveLength(0);
      }
    },
  );

  test('shows the first three campgrounds as one row each, then Show all', async () => {
    const campground = (id: string) => ({
      id,
      name: `Camp ${id}`,
      sites: 10,
      toilets: [],
      showers: [],
      water: [],
      cell: null,
    });
    renderSection(
      jest.fn().mockResolvedValue(
        facilities({
          campgrounds: ['1', '2', '3', '4', '5'].map(campground),
        }),
      ),
    );

    await screen.findByRole('heading', { name: 'Camp here' });
    expect(screen.getByText('Camp 3', { exact: false })).toBeInTheDocument();
    expect(screen.queryByText('Camp 4', { exact: false })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Show all (5)' }));

    expect(screen.getByText('Camp 5', { exact: false })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Show all/ })).toBeNull();
  });
});
