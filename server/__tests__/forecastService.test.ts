import { jest } from '@jest/globals';
import { LRUCache } from 'lru-cache';
import {
  ForecastService,
  NWS_USER_AGENT,
  type NwsPoints,
} from '../src/services/forecastService.js';
import { NotFoundError, UpstreamUnavailableError } from '../src/errors.js';
import { loadFixture } from './fixtures/loadFixture.js';

const POINTS_URL_PATTERN = /\/points\/37\.8651,-119\.5383$/;
const FORECAST_URL = 'https://api.weather.gov/gridpoints/HNX/70,148/forecast';
const GRID_URL = 'https://api.weather.gov/gridpoints/HNX/70,148';

const forecastBody = loadFixture('nwsForecast.json');
const gridBody = loadFixture('nwsGridData.json');

type ApiClient = ConstructorParameters<typeof ForecastService>[0];
type ParkModel = ConstructorParameters<typeof ForecastService>[1];

const newPointsCache = () => new LRUCache<string, NwsPoints>({ max: 500 });

function stubParkModel(park: unknown): ParkModel {
  return {
    findOne: jest.fn(async () => park),
  } as unknown as ParkModel;
}

function stubApiClient(get: (url: string) => Promise<{ data: unknown }>) {
  const stub = jest.fn(get);
  return { stub, client: { get: stub } as unknown as ApiClient };
}

const yosemite = { geolocation: { latitude: 37.8651, longitude: -119.5383 } };

const pointsBody = {
  properties: { forecast: FORECAST_URL, forecastGridData: GRID_URL },
};

describe('ForecastService', () => {
  test('returns all seven forecast fields for the park on the local visit date', async () => {
    const { client } = stubApiClient(async (url) => {
      if (POINTS_URL_PATTERN.test(url)) return { data: pointsBody };
      return { data: url === FORECAST_URL ? forecastBody : gridBody };
    });
    const service = new ForecastService(
      client,
      stubParkModel(yosemite),
      newPointsCache(),
    );

    await expect(
      service.getForecastByParkId('yose', '2026-12-06'),
    ).resolves.toEqual({
      high: 30,
      low: 10,
      weather: 'Mostly Sunny',
      windSpeed: '0 mph',
      precipitationChance: 1,
      icon: 'https://api.weather.gov/icons/land/day/cold?size=medium',
      humidity: 52,
    });
  });

  test('requests the forecast and the grid data without waiting for each other', async () => {
    let releaseForecast!: () => void;
    const forecastHeld = new Promise<void>((resolve) => {
      releaseForecast = resolve;
    });
    const { stub, client } = stubApiClient(async (url) => {
      if (POINTS_URL_PATTERN.test(url)) return { data: pointsBody };
      if (url === GRID_URL) return { data: gridBody };
      await forecastHeld;
      return { data: forecastBody };
    });
    const service = new ForecastService(
      client,
      stubParkModel(yosemite),
      newPointsCache(),
    );

    const pending = service.getForecastByParkId('yose', '2026-12-06');
    await new Promise((resolve) => setImmediate(resolve));

    expect(stub).toHaveBeenCalledWith(GRID_URL, expect.anything());
    releaseForecast();
    await pending;
  });

  test.each([
    {
      case: 'the park is unknown',
      park: null,
      get: async () => ({ data: {} }),
      error: NotFoundError,
      message: 'Park not found',
    },
    {
      case: 'the park has no coordinates',
      park: { geolocation: {} },
      get: async () => ({ data: {} }),
      error: NotFoundError,
      message: 'Park location not found',
    },
    {
      case: 'NWS fails',
      park: yosemite,
      get: async (): Promise<{ data: unknown }> => {
        throw new Error('NWS down');
      },
      error: UpstreamUnavailableError,
      message: 'Failed to fetch forecast data',
    },
  ])('throws the matching typed error when $case', async (failure) => {
    const consoleError = jest.spyOn(console, 'error');
    const { client } = stubApiClient(failure.get);
    const service = new ForecastService(
      client,
      stubParkModel(failure.park),
      newPointsCache(),
    );

    const error = await service
      .getForecastByParkId('missing', '2026-12-06')
      .catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(failure.error);
    expect(error).toHaveProperty('message', failure.message);
    expect(consoleError).not.toHaveBeenCalled();
  });

  test('an NWS failure keeps its cause', async () => {
    const cause = new Error('NWS down');
    const { client } = stubApiClient(async () => {
      throw cause;
    });
    const service = new ForecastService(
      client,
      stubParkModel(yosemite),
      newPointsCache(),
    );

    await expect(
      service.getForecastByParkId('yose', '2026-12-06'),
    ).rejects.toMatchObject({ cause });
  });

  test('sends the 8 s timeout and the Trailblzrs user agent on every NWS call', async () => {
    const { stub, client } = stubApiClient(async (url) => {
      if (POINTS_URL_PATTERN.test(url)) return { data: pointsBody };
      return { data: url === FORECAST_URL ? forecastBody : gridBody };
    });
    const service = new ForecastService(
      client,
      stubParkModel(yosemite),
      newPointsCache(),
    );

    await service.getForecastByParkId('yose', '2026-12-06');

    expect(NWS_USER_AGENT).toBe(
      '(Trailblzrs, https://github.com/kinskiwu/Trailblzrs)',
    );
    expect(stub).toHaveBeenCalledTimes(3);
    for (const [, config] of stub.mock.calls as unknown as [
      string,
      unknown,
    ][]) {
      expect(config).toEqual(
        expect.objectContaining({
          timeout: 8000,
          headers: expect.objectContaining({ 'User-Agent': NWS_USER_AGENT }),
        }),
      );
    }
  });

  test('two forecasts for the same park look up the NWS points once', async () => {
    const { stub, client } = stubApiClient(async (url) => {
      if (POINTS_URL_PATTERN.test(url)) return { data: pointsBody };
      return { data: url === FORECAST_URL ? forecastBody : gridBody };
    });
    const service = new ForecastService(
      client,
      stubParkModel(yosemite),
      newPointsCache(),
    );

    await service.getForecastByParkId('yose', '2026-12-06');
    await service.getForecastByParkId('yose', '2026-12-07');

    const pointsCalls = stub.mock.calls.filter(([url]) =>
      POINTS_URL_PATTERN.test(url),
    );
    expect(pointsCalls).toHaveLength(1);
  });
});
