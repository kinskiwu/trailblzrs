import {
  act,
  render,
  screen,
  fireEvent,
  waitFor,
} from '@testing-library/react';
import { mockAllIsIntersecting } from 'react-intersection-observer/test-utils';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import App from '../src/App';
import { ApiProvider, type Apis } from '../src/api/ApiProvider';
import { NearMeProvider } from '../src/contexts/NearMeContext';
import { TripDraftProvider } from '../src/contexts/TripDraftContext';
import type { Trip } from '../src/types';
import { mockParks } from '../__mocks__/mockParks';
import { NO_PARK_FILTERS } from '../src/lib/parkFilters';
import { newQueryClient, stubApis } from './support/stubApis';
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
  revision: 0,
  tripDetails,
  createdAt: '2025-03-01T00:00:00.000Z',
  updatedAt: '2025-03-01T00:00:00.000Z',
});

const dataLayerApis = (
  overrides: Partial<Pick<Apis['parks'], 'getParks'> & Apis['trips']> = {},
) => {
  const getParks =
    overrides.getParks ??
    jest.fn().mockResolvedValue({ parks: mockParks, pageCount: 3 });
  const apis = stubApis({
    parks: { getParks },
    trips: {
      getTrip: overrides.getTrip ?? jest.fn().mockResolvedValue(trip()),
      listTrips: overrides.listTrips ?? jest.fn().mockResolvedValue([]),
      createTrip: overrides.createTrip ?? jest.fn().mockResolvedValue('trip-1'),
      updateTrip: overrides.updateTrip ?? jest.fn().mockResolvedValue('trip-1'),
      getTripRoute:
        overrides.getTripRoute ?? jest.fn().mockResolvedValue(LIVE_ROUTE),
    },
  });
  return { apis, getParks: getParks as jest.Mock };
};

const renderAt = (route: string, apis: Apis, queryClient = newQueryClient()) =>
  render(
    <QueryClientProvider client={queryClient}>
      <ApiProvider apis={apis}>
        <TripDraftProvider>
          <NearMeProvider>
            <MemoryRouter initialEntries={[route]}>
              <App />
            </MemoryRouter>
          </NearMeProvider>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );

describe('client data layer', () => {
  afterEach(() => onlineManager.setOnline(true));

  test('the list asks for each next page once, in order, and stops at the auto-load cap', async () => {
    const { apis, getParks } = dataLayerApis();
    renderAt('/', apis);
    await screen.findAllByRole('button', { name: /^Add .* to trip$/ });

    act(() => mockAllIsIntersecting(true));
    await waitFor(() => expect(getParks).toHaveBeenCalledTimes(3));
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(getParks.mock.calls).toEqual([
      [{ ...NO_PARK_FILTERS, page: 1, sort: 'name' }],
      [{ ...NO_PARK_FILTERS, page: 2, sort: 'name' }],
      [{ ...NO_PARK_FILTERS, page: 3, sort: 'name' }],
    ]);
  });

  test('changing the state filter asks for the first page of it', async () => {
    const { apis, getParks } = dataLayerApis();
    renderAt('/', apis);
    await screen.findAllByRole('button', { name: /^Add .* to trip$/ });

    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    fireEvent.click(await screen.findByRole('checkbox', { name: 'CA' }));

    await waitFor(() =>
      expect(getParks).toHaveBeenLastCalledWith({
        ...NO_PARK_FILTERS,
        page: 1,
        state: ['CA'],
        sort: 'name',
      }),
    );
    expect(getParks).toHaveBeenCalledTimes(2);
  });

  test('a failed trip load shows the error once and does not re-request', async () => {
    const getTrip = jest.fn().mockRejectedValue(new Error('Network Error'));
    const { apis } = dataLayerApis({ getTrip });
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
    const withRoute = dataLayerApis({
      getTrip: jest
        .fn()
        .mockResolvedValue({ tripDetails: [day], route: SAVED_ROUTE }),
    });
    const first = renderAt('/trips/abc?day=all', withRoute.apis);
    expect(await screen.findByTestId('trip-map')).toBeInTheDocument();
    expect(withRoute.apis.trips.getTripRoute).toHaveBeenCalledWith('abc');
    first.unmount();

    const withoutRoute = dataLayerApis({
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
    const { apis } = dataLayerApis({ getTrip });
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
    const { apis } = dataLayerApis({ getTrip });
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
    const { apis } = dataLayerApis({ getParks });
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
    expect(
      screen.queryByText(/Couldn't load parks|Not saved on this phone yet/),
    ).not.toBeInTheDocument();
  });

  test('offline, the parks request still runs and shows its error', async () => {
    onlineManager.setOnline(false);
    const getParks = jest.fn().mockRejectedValue(new Error('Network Error'));
    const { apis } = dataLayerApis({ getParks });
    renderAt('/', apis, new QueryClient());

    expect(
      await screen.findByText('Not saved on this phone yet'),
    ).toBeInTheDocument();
    expect(getParks).toHaveBeenCalledTimes(1);
  });
});
