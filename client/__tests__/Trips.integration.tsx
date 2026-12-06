import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import App from '../src/App';
import { ApiProvider, type Apis } from '../src/api/ApiProvider';
import { TripDraftProvider } from '../src/contexts/TripDraftContext';
import type {
  Forecast,
  ParkAlert,
  ParkSelection,
  Trip,
  TripRoute,
  TripSummary,
  VehicleSettings,
} from '../src/types';
import { mockParks } from '../__mocks__/mockParks';
import { unusedApis } from './support/unusedApis';

jest.mock('../src/components/TripMap', () => ({
  __esModule: true,
  default: () => null,
}));

const NULL_FORECAST: Forecast = {
  high: null,
  low: null,
  weather: null,
  windSpeed: null,
  humidity: null,
  precipitationChance: null,
  icon: null,
};

const parkDetails = (parkId: string) => ({
  parkId,
  parkName: `Park ${parkId}`,
  state: 'CA',
  npsLink: `https://www.nps.gov/${parkId}`,
  directions: `https://www.nps.gov/${parkId}/directions`,
});

const parkSelections: ParkSelection[] = [
  { parkId: 'a', visitDate: '2026-12-10' },
  { parkId: 'b', visitDate: '2026-12-10' },
  { parkId: 'c', visitDate: '2026-12-11' },
  { parkId: 'd', visitDate: '2026-12-11' },
  { parkId: 'e', visitDate: '2026-12-11' },
];

const route: TripRoute = {
  start: { label: 'Denver, CO', lat: 39.74, lon: -104.99 },
  end: { label: 'Denver, CO', lat: 39.74, lon: -104.99 },
  roundTrip: true,
  maxDriveHours: 6,
  days: [],
  geometry: [],
};

const vehicle: VehicleSettings = {
  vehicleId: 48904,
  label: '2025 Toyota Sienna 2WD',
  mpg: 36,
  fuelType: 'Regular Gasoline',
  passengers: 7,
  pricePerGallon: 3.64,
};

const dayOf = (date: string): Trip['tripDetails'][number] => {
  const ids = parkSelections
    .filter((selection) => selection.visitDate === date)
    .map((selection) => selection.parkId);
  return {
    date,
    parkDetails: ids.map(parkDetails),
    forecastDetails: ids.map((parkId) => ({ parkId, ...NULL_FORECAST })),
  };
};

const savedTrip: Trip = {
  tripId: 'trip-1',
  tripDetails: [dayOf('2026-12-10'), dayOf('2026-12-11')],
  route,
  vehicle,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-02T00:00:00.000Z',
};

const axiosFailure = (message: string, response?: { status: number }) =>
  Object.assign(new Error(message), { isAxiosError: true, response });

const routedTrip: Trip = {
  ...savedTrip,
  route: {
    ...route,
    days: [
      {
        date: '2026-12-10',
        parkIds: ['a'],
        driveMinutes: 60,
        distanceMiles: 40,
        longDrive: false,
      },
    ],
  },
};

const stubApis = (
  trips: Partial<Apis['trips']> = {},
  parks: Partial<Apis['parks']> = {},
): Apis => ({
  ...unusedApis,
  parks: {
    getParks: jest.fn().mockResolvedValue(mockParks),
    getParksByIds: jest.fn().mockResolvedValue([]),
    getAlerts: jest.fn().mockResolvedValue([]),
    ...parks,
  },
  trips: {
    getTrip: jest.fn().mockResolvedValue(savedTrip),
    listTrips: jest.fn().mockResolvedValue([]),
    createTrip: jest.fn(),
    updateTrip: jest.fn().mockResolvedValue('trip-1'),
    ...trips,
  },
});

const freshQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });

const renderAt = (
  path: string,
  apis: Apis,
  queryClient: QueryClient = freshQueryClient(),
) =>
  render(
    <QueryClientProvider client={queryClient}>
      <ApiProvider apis={apis}>
        <TripDraftProvider initialVisitDate='2026-12-12'>
          <MemoryRouter initialEntries={[path]}>
            <App />
          </MemoryRouter>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );

const startEditing = async () => {
  fireEvent.click(await screen.findByText('Edit trip'));
  await screen.findByText('5 parks picked');
};

describe('Trips integration', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    onlineManager.setOnline(true);
    jest.restoreAllMocks();
  });

  test('edit trip: Edit loads selections, Save calls PUT with the route and returns to the itinerary', async () => {
    const apis = stubApis();
    renderAt('/trips/trip-1', apis);

    await startEditing();
    fireEvent.click(screen.getByText('Save changes'));

    expect(await screen.findByText('Your Itinerary')).toBeInTheDocument();
    expect(apis.trips.updateTrip).toHaveBeenCalledWith('trip-1', {
      parkSelections,
      route,
      vehicle,
    });
    expect(apis.trips.createTrip).not.toHaveBeenCalled();
  });

  test('save failure keeps the selections and shows an error with Retry', async () => {
    const updateTrip = jest
      .fn()
      .mockRejectedValueOnce(new Error('Request failed with status code 500'))
      .mockResolvedValue('trip-1');
    renderAt('/trips/trip-1', stubApis({ updateTrip }));

    await startEditing();
    fireEvent.click(screen.getByText('Save changes'));

    expect(
      await screen.findByText("Couldn't save your trip. Try again."),
    ).toBeInTheDocument();
    expect(screen.getByText('5 parks picked')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Retry'));

    expect(await screen.findByText('Your Itinerary')).toBeInTheDocument();
    expect(updateTrip).toHaveBeenCalledTimes(2);
  });

  test('changing the parks of a routed trip saves without the old route or vehicle', async () => {
    const apis = stubApis();
    renderAt('/trips/trip-1', apis);

    await startEditing();
    fireEvent.click(
      (await screen.findAllByRole('button', { name: /^Add .* to trip$/ }))[0],
    );
    fireEvent.click(screen.getByText('Save changes'));

    await screen.findByText('Your Itinerary');
    const [, body] = (apis.trips.updateTrip as jest.Mock).mock.calls[0];
    expect(body.parkSelections).toHaveLength(6);
    expect(body).not.toHaveProperty('route');
    expect(body).not.toHaveProperty('vehicle');
  });

  test('Cancel editing returns the Parks page to creating a new trip', async () => {
    const apis = stubApis();
    renderAt('/trips/trip-1', apis);

    await startEditing();
    fireEvent.click(screen.getByText('Cancel editing'));

    expect(screen.getByText('0 parks picked')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Create trip' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Save changes')).not.toBeInTheDocument();
  });

  test('Cancel editing clears a save error', async () => {
    const updateTrip = jest.fn().mockRejectedValue(new Error('500'));
    renderAt('/trips/trip-1', stubApis({ updateTrip }));

    await startEditing();
    fireEvent.click(screen.getByText('Save changes'));
    await screen.findByText("Couldn't save your trip. Try again.");
    fireEvent.click(screen.getByText('Cancel editing'));

    expect(
      screen.queryByText("Couldn't save your trip. Try again."),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Retry')).not.toBeInTheDocument();
  });

  test('bare /trips lists trips from GET /api/trips newest first and links to each', async () => {
    const summaries: TripSummary[] = [
      {
        tripId: 'newer',
        startDate: '2026-12-10',
        endDate: '2026-12-12',
        parkCount: 3,
        updatedAt: '2026-12-05T00:00:00.000Z',
      },
      {
        tripId: 'older',
        startDate: '2026-11-01',
        endDate: '2026-11-01',
        parkCount: 1,
        updatedAt: '2026-11-02T00:00:00.000Z',
      },
    ];
    renderAt(
      '/trips',
      stubApis({ listTrips: jest.fn().mockResolvedValue(summaries) }),
    );

    const links = await within(await screen.findByRole('list')).findAllByRole(
      'link',
    );

    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/trips/newer',
      '/trips/older',
    ]);
    expect(links[0]).toHaveTextContent('3 parks');
    expect(links[1]).toHaveTextContent('1 park');
  });

  test('bare /trips with no trips shows "No trips yet" and a link to /parks', async () => {
    renderAt('/trips', stubApis());

    expect(await screen.findByText('No trips yet')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Pick some parks' }),
    ).toHaveAttribute('href', '/parks');
  });

  test('a park with null forecast shows "Forecast available within 7 days of your visit"', async () => {
    renderAt('/trips/trip-1', stubApis());

    expect(
      (
        await screen.findAllByText(
          'Forecast available within 7 days of your visit',
        )
      ).length,
    ).toBeGreaterThan(0);
  });

  test('a park with a forecast shows rain chance and the NWS icon', async () => {
    const forecast: Forecast = {
      ...NULL_FORECAST,
      high: 60,
      weather: 'Mostly Sunny',
      precipitationChance: 20,
      icon: 'https://api.weather.gov/icons/land/day/few',
    };
    const [firstDay, secondDay] = savedTrip.tripDetails;
    const trip: Trip = {
      ...savedTrip,
      tripDetails: [
        {
          ...firstDay,
          forecastDetails: firstDay.forecastDetails.map((f) => ({
            ...f,
            ...forecast,
          })),
        },
        secondDay,
      ],
    };
    renderAt(
      '/trips/trip-1',
      stubApis({ getTrip: jest.fn().mockResolvedValue(trip) }),
    );

    expect((await screen.findAllByText('Rain: 20%')).length).toBe(2);
    expect(screen.getAllByAltText('Mostly Sunny')[0]).toHaveAttribute(
      'src',
      forecast.icon,
    );
    expect(
      screen.queryByText('Forecast available within 7 days of your visit'),
    ).not.toBeInTheDocument();
  });

  test('the itinerary offers the export menu in place of the Google Sheet button', async () => {
    renderAt('/trips/trip-1', stubApis());

    expect(
      await screen.findByRole('button', { name: 'Share' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Download GPX' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Add to calendar' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Google Sheet/)).not.toBeInTheDocument();
  });

  test('Download GPX waits for the route parks, so the file never lacks its waypoints', async () => {
    let resolveParks: (parks: typeof mockParks) => void = () => {};
    const getParksByIds = jest.fn().mockReturnValue(
      new Promise<typeof mockParks>((resolve) => {
        resolveParks = resolve;
      }),
    );
    const apis = stubApis({ getTrip: jest.fn().mockResolvedValue(routedTrip) });
    apis.parks.getParksByIds = getParksByIds;
    renderAt('/trips/trip-1', apis);

    await screen.findByRole('button', { name: 'Share' });
    expect(
      screen.queryByRole('button', { name: 'Download GPX' }),
    ).not.toBeInTheDocument();

    resolveParks(mockParks);

    expect(
      await screen.findByRole('button', { name: 'Download GPX' }),
    ).toBeInTheDocument();
  });

  test('Download GPX is hidden when the route parks fail to load, so no file lacks its waypoints', async () => {
    const apis = stubApis({ getTrip: jest.fn().mockResolvedValue(routedTrip) });
    apis.parks.getParksByIds = jest
      .fn()
      .mockRejectedValue(new Error('Network Error'));
    renderAt('/trips/trip-1', apis);

    await screen.findByRole('button', { name: 'Share' });
    await waitFor(() => expect(apis.parks.getParksByIds).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(
      screen.queryByRole('button', { name: 'Download GPX' }),
    ).not.toBeInTheDocument();
  });

  test('a trip that loads offline says it is the last copy loaded on this device', async () => {
    onlineManager.setOnline(false);
    renderAt('/trips/trip-1', stubApis());

    expect(
      await screen.findByText(
        'Offline: showing the last copy loaded on this device',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Your Itinerary')).toBeInTheDocument();
  });

  test('a trip that loads online shows no offline note', async () => {
    renderAt('/trips/trip-1', stubApis());

    await screen.findByText('Your Itinerary');
    expect(screen.queryByText(/^Offline:/)).not.toBeInTheDocument();
  });

  test('a trip never opened on this device says so offline, not an error or a spinner', async () => {
    onlineManager.setOnline(false);
    const getTrip = jest.fn().mockRejectedValue(new Error('Network Error'));
    renderAt('/trips/trip-1', stubApis({ getTrip }));

    expect(
      await screen.findByText(
        "This trip hasn't been opened on this device yet. Connect to load it.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
    expect(screen.queryByText(/Failed to load trip/)).not.toBeInTheDocument();
  });

  test('a trip whose request got no response says it was never opened here, even while the browser reports online', async () => {
    const getTrip = jest.fn().mockRejectedValue(axiosFailure('Network Error'));
    renderAt('/trips/trip-1', stubApis({ getTrip }));

    expect(
      await screen.findByText(
        "This trip hasn't been opened on this device yet. Connect to load it.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Failed to load trip/)).not.toBeInTheDocument();
  });

  test('a trip the server rejected shows the load error', async () => {
    const getTrip = jest
      .fn()
      .mockRejectedValue(
        axiosFailure('Request failed with status code 500', { status: 500 }),
      );
    renderAt('/trips/trip-1', stubApis({ getTrip }));

    expect(
      await screen.findByText(
        'Failed to load trip: Request failed with status code 500',
      ),
    ).toBeInTheDocument();
  });

  describe('prefetching listed trips for offline reading', () => {
    const summaries = (count: number): TripSummary[] =>
      Array.from({ length: count }, (_, i) => ({
        tripId: `trip-${i + 1}`,
        startDate: '2026-12-10',
        endDate: '2026-12-11',
        parkCount: 2,
        updatedAt: '2026-12-02T00:00:00.000Z',
      }));

    test('fetches each listed trip once, one at a time, at most 10', async () => {
      const pending: Array<() => void> = [];
      const getTrip = jest.fn(
        (tripId: string) =>
          new Promise<Trip>((resolve) => {
            pending.push(() => resolve({ ...savedTrip, tripId }));
          }),
      );
      const listTrips = jest.fn().mockResolvedValue(summaries(12));
      renderAt('/trips', stubApis({ getTrip, listTrips }));

      await waitFor(() => expect(getTrip).toHaveBeenCalledTimes(1));
      expect(getTrip).toHaveBeenLastCalledWith('trip-1');

      for (let done = 1; done < 10; done += 1) {
        pending.shift()!();
        await waitFor(() => expect(getTrip).toHaveBeenCalledTimes(done + 1));
        expect(getTrip).toHaveBeenLastCalledWith(`trip-${done + 1}`);
      }

      pending.shift()!();
      await waitFor(() => expect(pending).toHaveLength(0));
      expect(getTrip).toHaveBeenCalledTimes(10);
    });

    test('does not fetch a listed trip again when the list is shown again', async () => {
      const getTrip = jest.fn().mockResolvedValue(savedTrip);
      const listTrips = jest.fn().mockResolvedValue(summaries(2));
      const apis = stubApis({ getTrip, listTrips });
      const queryClient = freshQueryClient();

      const first = renderAt('/trips', apis, queryClient);
      await waitFor(() => expect(getTrip).toHaveBeenCalledTimes(2));
      first.unmount();

      renderAt('/trips', apis, queryClient);
      await screen.findAllByText(/2 parks/);
      await waitFor(() => expect(listTrips).toHaveBeenCalledTimes(2));
      expect(getTrip).toHaveBeenCalledTimes(2);
    });

    test('waits for the service worker to control the page, so the fetches reach its cache', async () => {
      const serviceWorker = Object.assign(new EventTarget(), {
        controller: null as object | null,
      });
      Object.defineProperty(navigator, 'serviceWorker', {
        value: serviceWorker,
        configurable: true,
      });
      try {
        const getTrip = jest.fn().mockResolvedValue(savedTrip);
        const listTrips = jest.fn().mockResolvedValue(summaries(1));
        renderAt('/trips', stubApis({ getTrip, listTrips }));

        await screen.findAllByText(/2 parks/);
        expect(getTrip).not.toHaveBeenCalled();

        serviceWorker.controller = {};
        serviceWorker.dispatchEvent(new Event('controllerchange'));

        await waitFor(() => expect(getTrip).toHaveBeenCalledWith('trip-1'));
      } finally {
        Reflect.deleteProperty(navigator, 'serviceWorker');
      }
    });

    test('does not fetch trips while offline', async () => {
      onlineManager.setOnline(false);
      const getTrip = jest.fn().mockResolvedValue(savedTrip);
      const listTrips = jest.fn().mockResolvedValue(summaries(2));
      renderAt('/trips', stubApis({ getTrip, listTrips }));

      await screen.findAllByText(/2 parks/);
      expect(getTrip).not.toHaveBeenCalled();
    });
  });

  const tripWithForecasts = (
    forecasts: Record<string, Partial<Forecast>>,
    overrides: Partial<Trip> = {},
  ): Trip => ({
    ...savedTrip,
    tripDetails: savedTrip.tripDetails.map((day) => ({
      ...day,
      forecastDetails: day.forecastDetails.map((forecast) => ({
        ...forecast,
        ...forecasts[forecast.parkId],
      })),
    })),
    ...overrides,
  });

  const renderTrip = (trip: Trip, parks: Partial<Apis['parks']> = {}) =>
    renderAt(
      '/trips/trip-1',
      stubApis({ getTrip: jest.fn().mockResolvedValue(trip) }, parks),
    );

  const alert = (id: string, title: string): ParkAlert => ({
    id,
    title,
    description: `${title} details`,
    category: 'Information',
    url: `https://www.nps.gov/alerts/${id}`,
    lastIndexedDate: '2026-12-06',
  });

  test('itinerary shows each park\'s alerts collapsed under "Alerts (n)"', async () => {
    const getAlerts = jest.fn(async (parkId: string) =>
      parkId === 'a'
        ? [alert('1', 'Tioga Road closed'), alert('2', 'Bear activity')]
        : [],
    );
    renderTrip(savedTrip, { getAlerts });

    const summary = await screen.findByText('Alerts (2)');
    expect(screen.getAllByText(/^Alerts \(/)).toHaveLength(1);
    expect(screen.getByText('Tioga Road closed')).not.toBeVisible();

    fireEvent.click(summary);

    expect(screen.getByText('Tioga Road closed')).toBeVisible();
    expect(getAlerts).toHaveBeenCalledWith('a');
  });

  test('itinerary renders when the alerts call fails', async () => {
    renderTrip(savedTrip, {
      getAlerts: jest.fn().mockRejectedValue(new Error('NPS down')),
    });

    expect(await screen.findByText('Your Itinerary')).toBeInTheDocument();
    expect(await screen.findByText('Park a')).toBeInTheDocument();
    expect(screen.queryByText(/^Alerts \(/)).not.toBeInTheDocument();
  });

  test('a stop shows high and low, feels like, rain chance and rating, with humidity and wind under Details', async () => {
    renderTrip(
      tripWithForecasts({
        a: {
          high: 90,
          low: 60,
          humidity: 70,
          windSpeed: '5 to 10 mph',
          precipitationChance: 10,
        },
      }),
    );

    expect(await screen.findByText('90° / 60°')).toBeInTheDocument();
    expect(screen.getByText('Feels 106°')).toBeInTheDocument();
    expect(screen.getByText('Rain: 10%')).toBeInTheDocument();
    expect(screen.getByText('Rough day')).toBeInTheDocument();
    expect(screen.getByText('Humidity: 70%')).not.toBeVisible();
    expect(screen.getByText('Wind: 5 to 10 mph')).not.toBeVisible();

    fireEvent.click(screen.getByText('Details'));

    expect(screen.getByText('Humidity: 70%')).toBeVisible();
  });

  test('a rainy day suggests a drier adjacent day and has no apply action', async () => {
    renderTrip(
      tripWithForecasts({
        a: { precipitationChance: 10 },
        b: { precipitationChance: 10 },
        c: { precipitationChance: 70 },
      }),
    );

    fireEvent.click(await screen.findByText('Day 2: 2026-12-11'));

    expect(
      await screen.findByText(
        'Rain likely on 2026-12-11. Park c looks drier on 2026-12-10.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /swap|apply|move/i }),
    ).not.toBeInTheDocument();
  });

  test("a trip with a route shows each day's drive time and miles", async () => {
    const withDays: Trip = {
      ...savedTrip,
      route: {
        ...route,
        days: [
          {
            date: '2026-12-10',
            parkIds: ['a', 'b'],
            driveMinutes: 150,
            distanceMiles: 141.4,
            longDrive: false,
          },
        ],
      },
    };
    renderTrip(withDays);

    expect(
      await screen.findByText('Drive: 2 h 30 min, 141 mi'),
    ).toBeInTheDocument();
  });

  test('client code never touches localStorage', async () => {
    const spy = jest.spyOn(Storage.prototype, 'setItem');
    renderAt('/trips/trip-1', stubApis());

    await startEditing();
    fireEvent.click(screen.getByText('Save changes'));
    await screen.findByText('Your Itinerary');

    expect(spy).not.toHaveBeenCalled();
  });
});
