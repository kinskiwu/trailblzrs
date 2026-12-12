import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import App from '../src/App';
import { ApiProvider, type Apis } from '../src/api/ApiProvider';
import { TripDraftProvider } from '../src/contexts/TripDraftContext';
import type { Forecast, Trip } from '../src/types';
import { unusedApis } from './support/unusedApis';

const NULL_FORECAST: Forecast = {
  high: null,
  low: null,
  weather: null,
  windSpeed: null,
  humidity: null,
  precipitationChance: null,
  icon: null,
};

const storedForecast: Forecast = { ...NULL_FORECAST, high: 60, low: 50 };
const liveForecast: Forecast = { ...NULL_FORECAST, high: 72, low: 55 };

const NO_FORECAST_COPY =
  'No forecast yet. NWS forecasts cover about the next 7 days.';

const inDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toLocaleDateString('en-CA');
};

const tripOn = (date: string, forecast: Forecast): Trip => ({
  tripId: 'trip-1',
  isOwner: true,
  tripDetails: [
    {
      date,
      parkDetails: [
        {
          parkId: 'yose',
          parkName: 'Yosemite',
          state: 'CA',
          npsLink: 'https://www.nps.gov/yose',
          directions: 'https://www.nps.gov/yose/directions',
        },
      ],
      forecastDetails: [{ parkId: 'yose', ...forecast }],
    },
  ],
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-02T00:00:00.000Z',
});

const renderItinerary = (trip: Trip, getForecast: jest.Mock) => {
  const apis = {
    ...unusedApis,
    parks: {
      getParks: jest.fn().mockResolvedValue({ parks: [], pageCount: 0 }),
      getParksByIds: jest.fn().mockResolvedValue([]),
      getPins: jest.fn(),
      getAlerts: jest.fn().mockResolvedValue([]),
    },
    trips: {
      getTrip: jest.fn().mockResolvedValue(trip),
      listTrips: jest.fn().mockResolvedValue([]),
      createTrip: jest.fn(),
      updateTrip: jest.fn(),
      getTripRoute: jest.fn(),
    },
    forecast: { getForecast },
  } as Apis;
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ApiProvider apis={apis}>
        <TripDraftProvider initialVisitDate={inDays(1)}>
          <MemoryRouter initialEntries={['/trips/trip-1']}>
            <App />
          </MemoryRouter>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );
};

describe('live forecast on the itinerary', () => {
  test('a stop inside the NWS window shows the live forecast over the stored one', async () => {
    const visitDate = inDays(2);
    const getForecast = jest.fn().mockResolvedValue(liveForecast);

    renderItinerary(tripOn(visitDate, storedForecast), getForecast);

    expect(await screen.findByText(/^72°/)).toBeInTheDocument();
    expect(screen.queryByText(/^60°/)).not.toBeInTheDocument();
    expect(getForecast).toHaveBeenCalledWith('yose', visitDate);
  });

  test('a stop outside the window makes no request and shows the stored forecast', async () => {
    const getForecast = jest.fn().mockResolvedValue(liveForecast);

    renderItinerary(tripOn(inDays(10), storedForecast), getForecast);

    expect(await screen.findByText(/^60°/)).toBeInTheDocument();
    expect(getForecast).not.toHaveBeenCalled();
  });

  test('a failed live request keeps the stored forecast', async () => {
    const getForecast = jest.fn().mockRejectedValue(new Error('NWS is down'));

    renderItinerary(tripOn(inDays(2), storedForecast), getForecast);

    await waitFor(() => expect(getForecast).toHaveBeenCalled());
    expect(await screen.findByText(/^60°/)).toBeInTheDocument();
  });

  test('a stop with no forecast says when forecasts begin', async () => {
    const getForecast = jest.fn();

    renderItinerary(tripOn(inDays(10), NULL_FORECAST), getForecast);

    expect(await screen.findByText(NO_FORECAST_COPY)).toBeInTheDocument();
  });
});
