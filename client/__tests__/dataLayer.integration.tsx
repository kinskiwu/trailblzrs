import { act, render, screen, fireEvent } from '@testing-library/react';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import Parks from '../src/pages/Parks';
import Trips from '../src/pages/Trips';
import { ApiProvider, type Apis } from '../src/api/ApiProvider';
import { TripDraftProvider } from '../src/contexts/TripDraftContext';
import type { Trip } from '../src/types';
import { mockParks } from '../__mocks__/mockParks';
import { unusedApis } from './support/unusedApis';
import type { StoredRoute, TripRoute } from '../src/types';

jest.mock('../src/components/TripMap', () => {
  const { createElement } = jest.requireActual('react');
  return {
    __esModule: true,
    default: () => createElement('div', { 'data-testid': 'trip-map' }),
  };
});

const FRESNO = {
  placeId: 'fresno-id',
  label: 'Fresno, CA',
  lat: 36.74,
  lon: -119.79,
};

const SAVED_ROUTE: StoredRoute = {
  startPlaceId: 'fresno-id',
  endPlaceId: 'fresno-id',
  roundTrip: true,
  maxDriveHours: 6,
  days: [{ date: '2025-03-10', parkIds: ['yose'] }],
};

const LIVE_ROUTE: TripRoute = {
  start: FRESNO,
  end: FRESNO,
  roundTrip: true,
  maxDriveHours: 6,
  geometry: [
    [-119.79, 36.74],
    [-119.54, 37.87],
  ],
  days: [
    {
      date: '2025-03-10',
      parkIds: ['yose'],
      driveMinutes: 90,
      distanceMiles: 70,
      longDrive: false,
    },
  ],
};

const trip = (tripDetails: Trip['tripDetails'] = []): Trip => ({
  tripId: 'abc',
  isOwner: true,
  tripDetails,
  createdAt: '2025-03-01T00:00:00.000Z',
  updatedAt: '2025-03-01T00:00:00.000Z',
});

const stubApis = (overrides: Partial<Apis['parks'] & Apis['trips']> = {}) => {
  const getParks =
    overrides.getParks ??
    jest.fn().mockResolvedValue({ parks: mockParks, pageCount: 3 });
  const apis: Apis = {
    ...unusedApis,
    parks: {
      getParks,
      getParksByIds: jest.fn().mockResolvedValue([]),
      getPins: jest.fn(),
      getAlerts: jest.fn().mockResolvedValue([]),
    },
    trips: {
      getTrip: overrides.getTrip ?? jest.fn().mockResolvedValue(trip()),
      listTrips: overrides.listTrips ?? jest.fn().mockResolvedValue([]),
      createTrip: overrides.createTrip ?? jest.fn().mockResolvedValue('trip-1'),
      updateTrip: overrides.updateTrip ?? jest.fn().mockResolvedValue('trip-1'),
      getTripRoute:
        overrides.getTripRoute ?? jest.fn().mockResolvedValue(LIVE_ROUTE),
    },
  };
  return { apis, getParks: getParks as jest.Mock };
};

const newQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });

const renderAt = (route: string, apis: Apis, queryClient = newQueryClient()) =>
  render(
    <QueryClientProvider client={queryClient}>
      <ApiProvider apis={apis}>
        <TripDraftProvider>
          <MemoryRouter initialEntries={[route]}>
            <Routes>
              <Route
                path='/'
                element={<Parks />}
              />
              <Route
                path='/trips/:tripId?'
                element={<Trips />}
              />
            </Routes>
          </MemoryRouter>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );

describe('client data layer', () => {
  afterEach(() => onlineManager.setOnline(true));

  test('changing page makes one parks request', async () => {
    const { apis, getParks } = stubApis();
    renderAt('/', apis);
    await screen.findByText('Page 1');

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    await screen.findByText('Page 2');

    expect(getParks.mock.calls).toEqual([
      [{ page: 1, state: null, sort: 'name' }],
      [{ page: 2, state: null, sort: 'name' }],
    ]);
  });

  test('changing the state filter resets the page to 1', async () => {
    const { apis, getParks } = stubApis();
    renderAt('/?page=3', apis);
    await screen.findByText('Page 3');

    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    fireEvent.change(screen.getByLabelText('State'), {
      target: { value: 'CA' },
    });
    await screen.findByText('Page 1');

    expect(getParks).toHaveBeenLastCalledWith({
      page: 1,
      state: 'CA',
      sort: 'name',
    });
    expect(getParks).toHaveBeenCalledTimes(2);
  });

  test('a failed trip load shows the error once and does not re-request', async () => {
    const getTrip = jest.fn().mockRejectedValue(new Error('Network Error'));
    const { apis } = stubApis({ getTrip });
    renderAt('/trips/abc', apis);

    expect(await screen.findAllByText(/Couldn.t load this trip/)).toHaveLength(
      1,
    );
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(getTrip).toHaveBeenCalledTimes(1);
    expect(getTrip).toHaveBeenCalledWith('abc');
    expect(screen.getAllByText(/Couldn.t load this trip/)).toHaveLength(1);
  });

  test('a saved trip with a stored route shows the trip map from the live route and one without does not', async () => {
    const day = { date: '2025-03-10', parkDetails: [], forecastDetails: [] };
    const withRoute = stubApis({
      getTrip: jest
        .fn()
        .mockResolvedValue({ tripDetails: [day], route: SAVED_ROUTE }),
    });
    const first = renderAt('/trips/abc', withRoute.apis);
    expect(await screen.findByTestId('trip-map')).toBeInTheDocument();
    expect(withRoute.apis.trips.getTripRoute).toHaveBeenCalledWith('abc');
    first.unmount();

    const withoutRoute = stubApis({
      getTrip: jest.fn().mockResolvedValue({ tripDetails: [day] }),
    });
    renderAt('/trips/abc', withoutRoute.apis);
    await screen.findByRole('heading', { name: 'Mar 10' });

    expect(screen.queryByTestId('trip-map')).not.toBeInTheDocument();
  });

  test('a failed background refetch keeps the trip on screen', async () => {
    const day = { date: '2025-03-10', parkDetails: [], forecastDetails: [] };
    const getTrip = jest
      .fn()
      .mockResolvedValueOnce(trip([day]))
      .mockRejectedValue(new Error('Network Error'));
    const { apis } = stubApis({ getTrip });
    const queryClient = newQueryClient();
    renderAt('/trips/abc', apis, queryClient);
    await screen.findByRole('heading', { name: 'Mar 10' });

    await act(async () => {
      await queryClient.refetchQueries({ queryKey: ['trips'] });
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(getTrip).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('heading', { name: 'Mar 10' })).toBeInTheDocument();
    expect(
      screen.queryByText(/Couldn.t load this trip/),
    ).not.toBeInTheDocument();
  });

  test('a failed trip load with the default query client does not retry', async () => {
    const getTrip = jest.fn().mockRejectedValue(new Error('Network Error'));
    const { apis } = stubApis({ getTrip });
    renderAt('/trips/abc', apis, new QueryClient());

    expect(
      await screen.findByText(/Couldn.t load this trip/),
    ).toBeInTheDocument();
    expect(getTrip).toHaveBeenCalledTimes(1);
  });

  test('a failed background refetch keeps the parks list on screen', async () => {
    const getParks = jest
      .fn()
      .mockResolvedValueOnce({ parks: mockParks, pageCount: 1 })
      .mockRejectedValue(new Error('Network Error'));
    const { apis } = stubApis({ getParks });
    const queryClient = newQueryClient();
    renderAt('/', apis, queryClient);
    await screen.findAllByRole('button', { name: /^Add .* to trip$/ });

    await act(async () => {
      await queryClient.refetchQueries({ queryKey: ['parks'] });
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(getParks).toHaveBeenCalledTimes(2);
    expect(
      screen.getAllByRole('button', { name: /^Add .* to trip$/ }).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText(/Failed to load parks/)).not.toBeInTheDocument();
  });

  test('offline, the parks request still runs and shows its error', async () => {
    onlineManager.setOnline(false);
    const getParks = jest.fn().mockRejectedValue(new Error('Network Error'));
    const { apis } = stubApis({ getParks });
    renderAt('/', apis, new QueryClient());

    expect(await screen.findByText(/Failed to load parks/)).toBeInTheDocument();
    expect(getParks).toHaveBeenCalledTimes(1);
  });
});
