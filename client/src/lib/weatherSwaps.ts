import type { DatedTripDay } from '../types';

const RAINY_AT = 60;
const DRY_AT_MOST = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface WeatherSwap {
  fromDate: string;
  toDate: string;
  parkId: string;
}

const shiftDate = (date: string, days: number): string =>
  new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);

const wettestRain = (day: DatedTripDay): number | null => {
  const chances = day.parkDetails.map(
    ({ parkId }) =>
      day.forecastDetails.find((forecast) => forecast.parkId === parkId)
        ?.precipitationChance ?? null,
  );
  return chances.length > 0 && chances.every((chance) => chance != null)
    ? Math.max(...(chances as number[]))
    : null;
};

export const suggestWeatherSwaps = (days: DatedTripDay[]): WeatherSwap[] => {
  const byDate = new Map(days.map((day) => [day.date, day]));

  const suggestions = days.flatMap((day) =>
    day.forecastDetails
      .filter(
        (forecast) =>
          forecast.precipitationChance != null &&
          forecast.precipitationChance >= RAINY_AT,
      )
      .flatMap(({ parkId }) => {
        const target = [-1, 1]
          .map((offset) => byDate.get(shiftDate(day.date, offset)))
          .flatMap((neighbour) => {
            const rain = neighbour && wettestRain(neighbour);
            return neighbour && rain != null && rain <= DRY_AT_MOST
              ? [{ date: neighbour.date, rain }]
              : [];
          })
          .sort((a, b) => a.rain - b.rain)[0];
        return target
          ? [{ fromDate: day.date, toDate: target.date, parkId }]
          : [];
      }),
  );

  return suggestions.filter(
    (swap, index) =>
      suggestions.findIndex(({ parkId }) => parkId === swap.parkId) === index,
  );
};
