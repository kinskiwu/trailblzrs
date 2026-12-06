import type { Forecast } from '../types';

const HEAT_INDEX_MIN_F = 80;
const WIND_CHILL_MAX_F = 50;
const WIND_CHILL_MIN_MPH = 3;

export type DayRating = 'great' | 'okay' | 'rough';

export const DAY_RATING_LABELS: Record<DayRating, string> = {
  great: 'Great day',
  okay: 'Okay day',
  rough: 'Rough day',
};

// https://www.wpc.ncep.noaa.gov/html/heatindex_equation.shtml
const heatIndexF = (t: number, rh: number): number => {
  const simple = 0.5 * (t + 61 + (t - 68) * 1.2 + rh * 0.094);
  if ((simple + t) / 2 < HEAT_INDEX_MIN_F) return simple;

  let index =
    -42.379 +
    2.04901523 * t +
    10.14333127 * rh -
    0.22475541 * t * rh -
    0.00683783 * t * t -
    0.05481717 * rh * rh +
    0.00122874 * t * t * rh +
    0.00085282 * t * rh * rh -
    0.00000199 * t * t * rh * rh;
  if (rh < 13 && t >= 80 && t <= 112) {
    index -= ((13 - rh) / 4) * Math.sqrt((17 - Math.abs(t - 95)) / 17);
  } else if (rh > 85 && t >= 80 && t <= 87) {
    index += ((rh - 85) / 10) * ((87 - t) / 5);
  }
  return index;
};

// https://www.weather.gov/safety/cold-wind-chill-chart
const windChillF = (t: number, mph: number): number =>
  35.74 + 0.6215 * t - 35.75 * mph ** 0.16 + 0.4275 * t * mph ** 0.16;

const topWindMph = (windSpeed: string): number =>
  Math.max(0, ...(windSpeed.match(/\d+/g) ?? []).map(Number));

export const feelsLikeF = ({
  high,
  humidity,
  windSpeed,
}: Forecast): number | null => {
  if (high == null) return null;
  if (high >= HEAT_INDEX_MIN_F) {
    return humidity == null ? null : Math.round(heatIndexF(high, humidity));
  }
  if (high <= WIND_CHILL_MAX_F) {
    if (windSpeed == null) return null;
    const mph = topWindMph(windSpeed);
    return mph >= WIND_CHILL_MIN_MPH ? Math.round(windChillF(high, mph)) : high;
  }
  return high;
};

export const rateDay = (forecast: Forecast): DayRating | null => {
  const rain = forecast.precipitationChance;
  const feelsLike = feelsLikeF(forecast);
  if (rain == null || feelsLike == null) return null;
  if (rain >= 60 || feelsLike < 32 || feelsLike > 95) return 'rough';
  if (rain <= 20 && feelsLike >= 50 && feelsLike <= 85) return 'great';
  return 'okay';
};
