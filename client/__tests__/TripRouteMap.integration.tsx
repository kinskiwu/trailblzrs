import { render, screen, act, waitFor } from '@testing-library/react';
import { QueryClientProvider, onlineManager } from '@tanstack/react-query';
import TripRouteMap from '../src/components/TripRouteMap';
import { ApiProvider } from '../src/api/ApiProvider';
import { toStoredRoute } from '../src/lib/storedRoute';
import type { Park, TripRoute } from '../src/types';
import { newQueryClient, stubApis } from './support/stubApis';

jest.mock('../src/components/TripMap', () => {
  const { createElement } = jest.requireActual('react');
  return {
    __esModule: true,
    default: ({
      parks,
      activeDay,
    }: {
      parks: { parkId: string }[];
      activeDay?: string;
    }) =>
      createElement('div', {
        'data-testid': 'trip-map',
        'data-parks': parks.map((park) => park.parkId).join(','),
        'data-active-day': activeDay ?? '',
      }),
  };
});

const FRESNO = {
  placeId: 'fresno-id',
  label: 'Fresno, CA',
  lat: 36.74,
  lon: -119.79,
};

const ROUTE: TripRoute = {
  start: FRESNO,
  end: FRESNO,
  roundTrip: true,
  maxDriveHours: 6,
  geometry: [
    [-119.79, 36.74],
    [-119.54, 37.87],
    [-113.0, 37.3],
    [-119.79, 36.74],
  ],
  days: [
    {
      date: '2026-12-07',
      parkIds: ['yose'],
      driveMinutes: 90,
      distanceMiles: 70,
      longDrive: false,
    },
    {
      date: '2026-12-08',
      parkIds: ['zion', 'nowhere'],
      driveMinutes: 400,
      distanceMiles: 380,
      longDrive: true,
    },
  ],
};

const park = (parkId: string, name: string, latitude: number | null): Park => ({
  parkId,
  name,
  activities: [],
  topics: [],
  geolocation: { latitude, longitude: latitude === null ? null : -115 },
});

const renderMap = (
  route: TripRoute | null = ROUTE,
  activeDay?: string,
  routeLoading = false,
) => {
  const getParksByIds = jest
    .fn()
    .mockResolvedValue([
      park('zion', 'Zion National Park', 37.3),
      park('nowhere', 'Hidden Park', null),
      park('yose', 'Yosemite National Park', 37.87),
    ]);
  const apis = stubApis({ parks: { getParksByIds } });
  const queryClient = newQueryClient();
  const tree = (shown: TripRoute | null, shownDay?: string) => (
    <QueryClientProvider client={queryClient}>
      <ApiProvider apis={apis}>
        <TripRouteMap
          storedRoute={toStoredRoute(shown ?? ROUTE)}
          route={shown ?? undefined}
          activeDay={shownDay}
          routeLoading={routeLoading}
        />
      </ApiProvider>
    </QueryClientProvider>
  );
  const view = render(tree(route, activeDay));
  return {
    getParksByIds,
    rerender: (shown: TripRoute | null, shownDay?: string) =>
      view.rerender(tree(shown, shownDay)),
  };
};

describe('TripRouteMap', () => {
  afterEach(() => act(() => onlineManager.setOnline(true)));

  test('online: the map gets the parks with coordinates in visit order', async () => {
    const { getParksByIds } = renderMap();

    const map = await screen.findByTestId('trip-map');

    expect(getParksByIds).toHaveBeenCalledWith(['yose', 'zion', 'nowhere']);
    await waitFor(() => expect(map).toHaveAttribute('data-parks', 'yose,zion'));
  });

  test('the active day is highlighted on the map and cleared when it is unset', async () => {
    const view = renderMap(ROUTE, '2026-12-08');
    const map = await screen.findByTestId('trip-map');
    expect(map).toHaveAttribute('data-active-day', '2026-12-08');

    view.rerender(ROUTE, undefined);

    expect(screen.getByTestId('trip-map')).toHaveAttribute(
      'data-active-day',
      '',
    );
  });

  test('a day that is not in the route any more is no longer highlighted', async () => {
    const view = renderMap(ROUTE, '2026-12-08');
    const map = await screen.findByTestId('trip-map');
    expect(map).toHaveAttribute('data-active-day', '2026-12-08');

    view.rerender(
      {
        ...ROUTE,
        days: ROUTE.days.map((day) => ({
          ...day,
          date: day.date.replace('12-0', '12-1'),
        })),
      },
      '2026-12-08',
    );

    expect(screen.getByTestId('trip-map')).toHaveAttribute(
      'data-active-day',
      '',
    );
  });

  test.each([
    { name: 'offline', online: false, route: ROUTE },
    { name: 'online with the stored route alone', online: true, route: null },
  ])(
    '$name: keeps the map area and says the map cannot load',
    ({ online, route }) => {
      act(() => onlineManager.setOnline(online));
      renderMap(route);

      expect(screen.queryByTestId('trip-map')).not.toBeInTheDocument();
      expect(
        screen.getByText(/The map can't load right now/),
      ).toBeInTheDocument();
    },
  );

  test('shows a loading map, not the unavailable message, while the live route loads', () => {
    renderMap(null, undefined, true);

    expect(
      screen.getByRole('status', { name: 'Loading the map' }),
    ).toBeVisible();
    expect(screen.queryByText(/The map can't load right now/)).toBeNull();
  });
});
