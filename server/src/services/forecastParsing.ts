import type { Forecast } from '../types.js';

export interface NwsPeriod {
  startTime: string;
  isDaytime: boolean;
  temperature: number;
  shortForecast: string;
  windSpeed: string;
  icon: string;
  probabilityOfPrecipitation?: { value: number | null };
}

export interface HumidityReading {
  validTime: string;
  value: number | null;
}

type DailyForecast = Omit<Forecast, 'humidity'>;

const MS_PER_MINUTE = 60_000;
const ISO_DATE_LENGTH = 10;

export function localDate(isoWithOffset: string): string {
  return isoWithOffset.slice(0, ISO_DATE_LENGTH);
}

export function utcOffsetMinutes(isoWithOffset: string): number {
  const match = /([+-])(\d{2}):(\d{2})$/.exec(isoWithOffset);
  if (!match) return 0;

  const [, sign, hours, minutes] = match;
  const magnitude = Number(hours) * 60 + Number(minutes);
  return sign === '-' ? -magnitude : magnitude;
}

export function parseDailyForecast(
  periods: NwsPeriod[],
  visitDate: string,
): DailyForecast {
  const forecast: DailyForecast = {
    high: null,
    low: null,
    weather: null,
    windSpeed: null,
    precipitationChance: null,
    icon: null,
  };

  for (const period of periods) {
    if (localDate(period.startTime) !== visitDate) continue;

    if (!period.isDaytime) {
      forecast.low = period.temperature;
      continue;
    }

    forecast.high = period.temperature;
    forecast.weather = period.shortForecast;
    forecast.windSpeed = period.windSpeed;
    forecast.precipitationChance =
      period.probabilityOfPrecipitation?.value ?? null;
    forecast.icon = period.icon;
  }

  return forecast;
}

export function averageHumidity(
  readings: HumidityReading[],
  visitDate: string,
  offsetMinutes: number,
): number | null {
  const onVisitDate: number[] = [];

  for (const { validTime, value } of readings) {
    if (value === null) continue;

    const startUtc = Date.parse(validTime.split('/')[0]);
    const startLocal = new Date(startUtc + offsetMinutes * MS_PER_MINUTE);
    if (startLocal.toISOString().slice(0, ISO_DATE_LENGTH) === visitDate) {
      onVisitDate.push(value);
    }
  }

  if (onVisitDate.length === 0) return null;

  const sum = onVisitDate.reduce((total, value) => total + value, 0);
  return Math.round(sum / onVisitDate.length);
}
