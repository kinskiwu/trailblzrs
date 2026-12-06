import { feelsLikeF, rateDay } from '../src/lib/dayRating';
import type { Forecast } from '../src/types';

const forecast = (overrides: Partial<Forecast>): Forecast => ({
  high: null,
  low: null,
  weather: null,
  windSpeed: null,
  humidity: null,
  precipitationChance: null,
  icon: null,
  ...overrides,
});

describe('feelsLikeF', () => {
  // Expected values from the NWS heat index and wind chill charts (weather.gov).
  test.each([
    ['heat index at 90F and 70%', { high: 90, humidity: 70 }, 106],
    ['heat index at 90F and 50%', { high: 90, humidity: 50 }, 95],
    ['heat index at 80F and 40% is the high', { high: 80, humidity: 40 }, 80],
    [
      'high humidity adjustment at 85F and 90%',
      { high: 85, humidity: 90 },
      102,
    ],
    ['low humidity adjustment at 95F and 10%', { high: 95, humidity: 10 }, 89],
    ['wind chill at 30F with "10 mph"', { high: 30, windSpeed: '10 mph' }, 21],
    ['wind chill at 40F with "15 mph"', { high: 40, windSpeed: '15 mph' }, 32],
    [
      'wind chill uses the top of "5 to 10 mph"',
      { high: 30, windSpeed: '5 to 10 mph' },
      21,
    ],
    ['wind chill at 40F and 3 mph', { high: 40, windSpeed: '3 mph' }, 38],
    ['wind under 3 mph is the high', { high: 40, windSpeed: '2 mph' }, 40],
    [
      'mild day is the high',
      { high: 65, humidity: 80, windSpeed: '20 mph' },
      65,
    ],
    ['79F ignores humidity', { high: 79, humidity: 99 }, 79],
    ['51F ignores wind', { high: 51, windSpeed: '30 mph' }, 51],
  ])('%s', (_name, input, expected) => {
    expect(feelsLikeF(forecast(input))).toBe(expected);
  });

  test.each([
    ['no high', { humidity: 50, windSpeed: '10 mph' }],
    ['hot day without humidity', { high: 90 }],
    ['cold day without wind', { high: 30 }],
  ])('null when an input it needs is null: %s', (_name, input) => {
    expect(feelsLikeF(forecast(input))).toBeNull();
  });
});

describe('rateDay', () => {
  test.each([
    ['rain 60 is rough', { high: 70, precipitationChance: 60 }, 'rough'],
    [
      'rain 59 on a mild day is okay',
      { high: 70, precipitationChance: 59 },
      'okay',
    ],
    [
      'rain 20 on a mild day is great',
      { high: 70, precipitationChance: 20 },
      'great',
    ],
    [
      'rain 21 on a mild day is okay',
      { high: 70, precipitationChance: 21 },
      'okay',
    ],
    [
      'feels 50 is great',
      { high: 50, windSpeed: '2 mph', precipitationChance: 0 },
      'great',
    ],
    [
      'feels 49 is okay',
      { high: 49, windSpeed: '2 mph', precipitationChance: 0 },
      'okay',
    ],
    [
      'feels 32 is okay',
      { high: 32, windSpeed: '2 mph', precipitationChance: 0 },
      'okay',
    ],
    [
      'feels 31 is rough',
      { high: 31, windSpeed: '2 mph', precipitationChance: 0 },
      'rough',
    ],
    [
      'feels 85 is great',
      { high: 85, humidity: 45, precipitationChance: 0 },
      'great',
    ],
    [
      'feels 95 is okay',
      { high: 90, humidity: 50, precipitationChance: 0 },
      'okay',
    ],
    [
      'feels above 95 is rough',
      { high: 90, humidity: 70, precipitationChance: 0 },
      'rough',
    ],
  ])('%s', (_name, input, expected) => {
    expect(rateDay(forecast(input))).toBe(expected);
  });

  test.each([
    ['no rain chance', { high: 70 }],
    ['no feels like', { precipitationChance: 10 }],
  ])('null when %s', (_name, input) => {
    expect(rateDay(forecast(input))).toBeNull();
  });
});
