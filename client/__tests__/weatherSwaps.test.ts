import { suggestWeatherSwaps } from '../src/lib/weatherSwaps';
import type { DatedTripDay } from '../src/types';

const day = (
  date: string,
  parks: Record<string, number | null>,
): DatedTripDay => ({
  date,
  parkDetails: Object.keys(parks).map((parkId) => ({
    parkId,
    parkName: parkId,
    state: 'CA',
    npsLink: '',
    directions: '',
  })),
  forecastDetails: Object.entries(parks).map(
    ([parkId, precipitationChance]) => ({
      parkId,
      high: 60,
      low: 40,
      weather: null,
      windSpeed: null,
      humidity: null,
      precipitationChance,
      icon: null,
    }),
  ),
});

describe('suggestWeatherSwaps', () => {
  test('suggests moving a 70% rain park to an adjacent 10% day', () => {
    const days = [
      day('2026-12-07', { yosemite: 10 }),
      day('2026-12-08', { sequoia: 70 }),
    ];

    expect(suggestWeatherSwaps(days)).toEqual([
      { fromDate: '2026-12-08', toDate: '2026-12-07', parkId: 'sequoia' },
    ]);
  });

  test('does not suggest a non-adjacent day', () => {
    const days = [
      day('2026-12-07', { a: 10 }),
      day('2026-12-08', { b: 40 }),
      day('2026-12-09', { c: 70 }),
    ];

    expect(suggestWeatherSwaps(days)).toEqual([]);
  });

  test('moves only when every park on the target day is at 30% or less', () => {
    const days = [
      day('2026-12-07', { a: 30, b: 31 }),
      day('2026-12-08', { c: 60 }),
    ];

    expect(suggestWeatherSwaps(days)).toEqual([]);
    expect(
      suggestWeatherSwaps([day('2026-12-07', { a: 30 }), days[1]]),
    ).toHaveLength(1);
  });

  test('a park at 59% is not suggested', () => {
    const days = [day('2026-12-07', { a: 0 }), day('2026-12-08', { b: 59 })];

    expect(suggestWeatherSwaps(days)).toEqual([]);
  });

  test('null forecasts neither trigger nor receive a swap', () => {
    expect(
      suggestWeatherSwaps([
        day('2026-12-07', { a: null }),
        day('2026-12-08', { b: 80 }),
      ]),
    ).toEqual([]);
    expect(
      suggestWeatherSwaps([
        day('2026-12-07', { a: 80 }),
        day('2026-12-08', { b: null }),
      ]),
    ).toEqual([]);
  });

  test('picks the drier neighbour and suggests each park once', () => {
    const days = [
      day('2026-12-07', { a: 20 }),
      day('2026-12-08', { b: 90, c: 80 }),
      day('2026-12-09', { d: 10 }),
    ];

    expect(suggestWeatherSwaps(days)).toEqual([
      { fromDate: '2026-12-08', toDate: '2026-12-09', parkId: 'b' },
      { fromDate: '2026-12-08', toDate: '2026-12-09', parkId: 'c' },
    ]);
  });

  test('adjacent means the next calendar date across a month end', () => {
    const days = [day('2026-12-31', { a: 70 }), day('2027-01-01', { b: 10 })];

    expect(suggestWeatherSwaps(days)).toEqual([
      { fromDate: '2026-12-31', toDate: '2027-01-01', parkId: 'a' },
    ]);
  });

  test('a day with a park that has no forecast entry never receives a swap', () => {
    const target = day('2026-12-09', { b: 10, c: 10 });
    target.forecastDetails = target.forecastDetails.filter(
      (forecast) => forecast.parkId === 'b',
    );

    expect(suggestWeatherSwaps([day('2026-12-08', { a: 70 }), target])).toEqual(
      [],
    );
  });

  test('suggests each park once even when it has several rainy entries', () => {
    const rainyTwice = day('2026-12-08', { a: 70 });
    const secondEntry = day('2026-12-09', { a: 80 });

    expect(
      suggestWeatherSwaps([
        day('2026-12-07', { b: 10 }),
        rainyTwice,
        secondEntry,
        day('2026-12-10', { c: 10 }),
      ]).filter((swap) => swap.parkId === 'a'),
    ).toEqual([{ fromDate: '2026-12-08', toDate: '2026-12-07', parkId: 'a' }]);
  });
});
