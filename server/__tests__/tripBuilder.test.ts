import { jest } from '@jest/globals';
import {
  EMPTY_FORECAST,
  MissingParksError,
  buildTripDetails,
  validateParkSelections,
} from '../src/services/tripBuilder.js';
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
  const deps = {
    parksService: { getParksByIds },
    forecastService: { getForecastByParkId },
  } as unknown as Deps;
  return { deps, getForecastByParkId };
}

describe('validateParkSelections', () => {
  test('rejects an empty selection list and accepts a single park', () => {
    expect(validateParkSelections([])).toEqual({
      ok: false,
      message: 'Add at least one park',
    });
    expect(validateParkSelections(fiveSelections.slice(0, 1))).toEqual({
      ok: true,
      selections: [selection(0)],
    });
  });

  test.each([
    [
      'a bad visitDate, naming its index',
      [selection(0), { parkId: 'p', visitDate: '2026/12/06' }],
      'parkSelections[1]',
    ],
    [
      'an empty parkId, naming its index',
      [{ parkId: '', visitDate: '2026-12-06' }],
      'parkSelections[0]',
    ],
    ['a non-object item, naming its index', ['yose'], 'parkSelections[0]'],
    [
      'duplicate parkIds',
      [selection(0), selection(0, '2026-12-07')],
      'Each park can appear only once',
    ],
    [
      'non-array input',
      { parkId: 'p', visitDate: '2026-12-06' },
      'parkSelections must be an array',
    ],
    ['missing input', undefined, 'parkSelections must be an array'],
  ])('rejects %s', (_label, input, message) => {
    const result = validateParkSelections(input);

    expect(result.ok).toBe(false);
    expect(!result.ok && result.message).toContain(message);
  });
});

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

  test('a failed forecast stores EMPTY_FORECAST for that park and the trip still builds', async () => {
    const { deps } = stubDeps(async (parkId) => {
      if (parkId === 'park-2') throw new Error('NWS down');
      return FORECAST;
    });

    const [day] = await buildTripDetails(fiveSelections, deps);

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
});
