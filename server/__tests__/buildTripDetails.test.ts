import { jest } from '@jest/globals';
import {
  EMPTY_FORECAST,
  MissingParksError,
  buildTripDetails,
} from '../src/services/buildTripDetails.js';
import type { Forecast, ParkSelection } from '../src/types.js';

type Deps = Parameters<typeof buildTripDetails>[1];

const FORECAST: Forecast = {
  high: 75,
  low: 50,
  weather: 'Sunny',
  windSpeed: '5 mph',
  humidity: 40,
  precipitationChance: 10,
  icon: 'https://mock.com/icon.png',
};

const selection = (index: number, visitDate = '2026-12-06'): ParkSelection => ({
  parkId: `park-${index}`,
  visitDate,
});

const fiveSelections = [0, 1, 2, 3, 4].map((i) => selection(i));

function stubDeps(
  forecastFor: (parkId: string) => Promise<Forecast> = async () => FORECAST,
  knownParkIds?: string[],
  forecastConcurrency = 4,
) {
  const getForecastByParkId = jest.fn(
    async (parkId: string, _visitDate: string) => forecastFor(parkId),
  );
  const getParksByIds = jest.fn(async (ids: string[]) =>
    ids
      .filter((id) => !knownParkIds || knownParkIds.includes(id))
      .map((parkId) => ({
        parkId,
        name: `Park ${parkId}`,
        state: 'CA',
        npsLink: `https://mock.com/${parkId}`,
        directions: `https://mock.com/${parkId}/directions`,
      })),
  );
  const warn = jest.fn();
  const deps = {
    parksService: { getParksByIds },
    forecastService: { getForecastByParkId },
    forecastConcurrency,
    logger: { warn },
  } as unknown as Deps;
  return { deps, getForecastByParkId, warn };
}

describe('buildTripDetails', () => {
  test('groups selections by date, sorted ascending', async () => {
    const { deps } = stubDeps();

    const days = await buildTripDetails(
      [
        selection(0, '2026-12-08'),
        selection(1, '2026-12-06'),
        selection(2, '2026-12-08'),
      ],
      deps,
    );

    expect(days.map((day) => day.date)).toEqual(['2026-12-06', '2026-12-08']);
    expect(days[1]?.parkDetails.map((park) => park.parkId)).toEqual([
      'park-0',
      'park-2',
    ]);
    expect(days[0]?.parkDetails[0]).toEqual({
      parkId: 'park-1',
      parkName: 'Park park-1',
      state: 'CA',
      npsLink: 'https://mock.com/park-1',
      directions: 'https://mock.com/park-1/directions',
    });
    expect(days[0]?.forecastDetails).toEqual([
      { parkId: 'park-1', ...FORECAST },
    ]);
  });

  test('puts parks with no visit date in one day with no date and no forecast', async () => {
    const { deps, getForecastByParkId } = stubDeps();

    const days = await buildTripDetails(
      [{ parkId: 'park-1' }, { parkId: 'park-0' }],
      deps,
    );

    expect(getForecastByParkId).not.toHaveBeenCalled();
    expect(days).toHaveLength(1);
    expect(days[0]?.date).toBeUndefined();
    expect(days[0]?.parkDetails.map((park) => park.parkId)).toEqual([
      'park-1',
      'park-0',
    ]);
    expect(days[0]?.forecastDetails).toEqual([]);
  });

  test('builds no days for no parks', async () => {
    const { deps } = stubDeps();

    expect(await buildTripDetails([], deps)).toEqual([]);
  });

  test('a failed forecast logs its park ID, stores EMPTY_FORECAST for that park and the trip still builds', async () => {
    const { deps, warn } = stubDeps(async (parkId) => {
      if (parkId === 'park-2') throw new Error('NWS down');
      return FORECAST;
    });

    const [day] = await buildTripDetails(fiveSelections, deps);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.join(' ')).toContain('park-2');

    expect(day?.forecastDetails.find((f) => f.parkId === 'park-2')).toEqual({
      parkId: 'park-2',
      ...EMPTY_FORECAST,
    });
    expect(day?.forecastDetails).toHaveLength(5);
    expect(day?.forecastDetails.find((f) => f.parkId === 'park-0')).toEqual({
      parkId: 'park-0',
      ...FORECAST,
    });
  });

  test('forecasts are requested in parallel', async () => {
    const releases: (() => void)[] = [];
    const { deps, getForecastByParkId } = stubDeps(
      () => new Promise((resolve) => releases.push(() => resolve(FORECAST))),
      undefined,
      5,
    );

    const building = buildTripDetails(fiveSelections, deps);
    await new Promise((resolve) => setImmediate(resolve));

    expect(getForecastByParkId).toHaveBeenCalledTimes(5);
    releases.forEach((release) => release());
    await building;
  });

  test('throws MissingParksError listing ids absent from the DB', async () => {
    const { deps, getForecastByParkId } = stubDeps(undefined, [
      'park-0',
      'park-1',
      'park-4',
    ]);

    const error = await buildTripDetails(fiveSelections, deps).catch((e) => e);

    expect(error).toBeInstanceOf(MissingParksError);
    expect(error.missingIds).toEqual(['park-2', 'park-3']);
    expect(getForecastByParkId).not.toHaveBeenCalled();
  });

  test('never has more forecast calls in flight than forecastConcurrency', async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    const { deps, getForecastByParkId } = stubDeps(async () => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((resolve) => setImmediate(resolve));
      inFlight -= 1;
      return FORECAST;
    });
    const tenSelections = Array.from({ length: 10 }, (_, i) => selection(i));

    const [day] = await buildTripDetails(tenSelections, deps);

    expect(getForecastByParkId).toHaveBeenCalledTimes(10);
    expect(maxInFlight).toBe(4);
    expect(day?.forecastDetails).toHaveLength(10);
  });
});
