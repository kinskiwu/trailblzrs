import {
  averageHumidity,
  localDate,
  parseDailyForecast,
  utcOffsetMinutes,
  type NwsPeriod,
} from '../src/services/forecastParsing.js';
import { loadFixture } from './fixtures/loadFixture.js';

const { periods } = loadFixture<{ properties: { periods: NwsPeriod[] } }>(
  'nwsForecast.json',
).properties;
const { values } = loadFixture<{
  properties: {
    relativeHumidity: { values: { validTime: string; value: number | null }[] };
  };
}>('nwsGridData.json').properties.relativeHumidity;

const PACIFIC_STANDARD_OFFSET = -480;

describe('localDate and utcOffsetMinutes', () => {
  test('evening period with -08:00 offset counts on its local date', () => {
    expect(localDate('2026-12-06T18:00:00-08:00')).toBe('2026-12-06');
  });

  test.each([
    ['2026-12-06T18:00:00-08:00', -480],
    ['2026-07-06T18:00:00-07:00', -420],
    ['2026-12-06T18:00:00+05:30', 330],
    ['2026-12-06T18:00:00+00:00', 0],
  ])('utcOffsetMinutes(%s) is %d', (iso, minutes) => {
    expect(utcOffsetMinutes(iso)).toBe(minutes);
  });
});

describe('parseDailyForecast', () => {
  test('takes high, weather, wind, rain chance and icon from the daytime period and low from the night period', () => {
    expect(parseDailyForecast(periods, '2026-12-06')).toEqual({
      high: 30,
      low: 10,
      weather: 'Mostly Sunny',
      windSpeed: '0 mph',
      precipitationChance: 1,
      icon: 'https://api.weather.gov/icons/land/day/cold?size=medium',
    });
  });

  test('returns all nulls when no period matches the date', () => {
    expect(parseDailyForecast(periods, '2027-01-30')).toEqual({
      high: null,
      low: null,
      weather: null,
      windSpeed: null,
      precipitationChance: null,
      icon: null,
    });
  });

  test('rain chance is null when the period has none', () => {
    const [daytime] = periods;
    const withoutChance = [
      { ...daytime, probabilityOfPrecipitation: undefined },
    ];

    expect(
      parseDailyForecast(withoutChance, '2026-12-06').precipitationChance,
    ).toBeNull();
  });
});

describe('averageHumidity', () => {
  test('averages only hours on the local visit date and rounds', () => {
    expect(averageHumidity(values, '2026-12-06', PACIFIC_STANDARD_OFFSET)).toBe(
      52,
    );
  });

  test('returns null when no hours match', () => {
    expect(
      averageHumidity(values, '2027-01-30', PACIFIC_STANDARD_OFFSET),
    ).toBeNull();
  });

  test('ignores null values', () => {
    const withGaps = [
      { validTime: '2026-12-06T10:00:00+00:00/PT1H', value: 40 },
      { validTime: '2026-12-06T11:00:00+00:00/PT1H', value: null },
      { validTime: '2026-12-06T12:00:00+00:00/PT1H', value: 51 },
    ];

    expect(
      averageHumidity(withGaps, '2026-12-06', PACIFIC_STANDARD_OFFSET),
    ).toBe(46);
  });
});
