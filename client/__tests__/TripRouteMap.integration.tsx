import { render, screen, fireEvent, act } from '@testing-library/react';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import TripRouteMap from '../src/components/TripRouteMap';
import { ApiProvider, type Apis } from '../src/api/ApiProvider';
import type { Park, TripRoute } from '../src/types';
import { unusedApis } from './support/unusedApis';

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

const ROUTE: TripRoute = {
  start: { label: 'Fresno, CA', lat: 36.74, lon: -119.79 },
  end: { label: 'Fresno, CA', lat: 36.74, lon: -119.79 },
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
  historicalRelevance: [],
  geolocation: { latitude, longitude: latitude === null ? null : -115 },
});

const renderMap = (route: TripRoute = ROUTE) => {
  const getParksByIds = jest
    .fn()
    .mockResolvedValue([
      park('zion', 'Zion National Park', 37.3),
      park('nowhere', 'Hidden Park', null),
      park('yose', 'Yosemite National Park', 37.87),
    ]);
  const apis: Apis = {
    ...unusedApis,
    parks: {
      getParks: jest.fn(),
      getParksByIds,
      getAlerts: jest.fn().mockResolvedValue([]),
    },
    trips: {
      getTrip: jest.fn(),
      listTrips: jest.fn(),
      createTrip: jest.fn(),
      updateTrip: jest.fn(),
    },
  };
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const tree = (shown: TripRoute) => (
    <QueryClientProvider client={queryClient}>
      <ApiProvider apis={apis}>
        <TripRouteMap route={shown} />
      </ApiProvider>
    </QueryClientProvider>
  );
  const view = render(tree(route));
  return {
    getParksByIds,
    rerender: (shown: TripRoute) => view.rerender(tree(shown)),
  };
};

describe('TripRouteMap', () => {
  afterEach(() => act(() => onlineManager.setOnline(true)));

  test('online: the map gets the parks with coordinates in visit order', async () => {
    const { getParksByIds } = renderMap();

    const map = await screen.findByTestId('trip-map');

    expect(getParksByIds).toHaveBeenCalledWith(['yose', 'zion', 'nowhere']);
    expect(map).toHaveAttribute('data-parks', 'yose,zion');
  });

  test('tapping a day highlights it on the map and tapping it again clears it', async () => {
    renderMap();
    const map = await screen.findByTestId('trip-map');
    const day2 = screen.getByRole('button', { name: /Day 2/ });

    fireEvent.click(day2);
    expect(map).toHaveAttribute('data-active-day', '2026-12-08');
    expect(day2).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(day2);
    expect(map).toHaveAttribute('data-active-day', '');
  });

  test('a day that is not in the route any more is no longer highlighted', async () => {
    const view = renderMap();
    const map = await screen.findByTestId('trip-map');
    fireEvent.click(screen.getByRole('button', { name: /Day 2/ }));
    expect(map).toHaveAttribute('data-active-day', '2026-12-08');

    view.rerender({
      ...ROUTE,
      days: ROUTE.days.map((day) => ({
        ...day,
        date: day.date.replace('12-0', '12-1'),
      })),
    });

    expect(screen.getByTestId('trip-map')).toHaveAttribute(
      'data-active-day',
      '',
    );
  });

  test('offline: shows the route outline and park list instead of the map', async () => {
    act(() => onlineManager.setOnline(false));
    renderMap();

    expect(screen.getByText('Map tiles need a connection')).toBeInTheDocument();
    expect(screen.queryByTestId('trip-map')).not.toBeInTheDocument();
    const names = await screen.findAllByRole('listitem');
    expect(names.map((item) => item.textContent)).toEqual([
      '1. Yosemite National Park',
      '2. Zion National Park',
      '3. Hidden Park',
    ]);
  });
});
