import pLimit from 'p-limit';
import type { Forecast, ParkSelection, TripDay } from '../types.js';
import { errorMessage } from '../errors.js';
import type { ForecastService } from './forecastService.js';
import type { ParksService } from './parksService.js';

export const EMPTY_FORECAST: Forecast = {
  high: null,
  low: null,
  weather: null,
  windSpeed: null,
  humidity: null,
  precipitationChance: null,
  icon: null,
};

export class MissingParksError extends Error {
  constructor(public readonly missingIds: string[]) {
    super(`Parks not found in DB: ${missingIds}`);
    this.name = 'MissingParksError';
  }
}

export interface TripBuilderDeps {
  parksService: Pick<ParksService, 'getParksByIds'>;
  forecastService: Pick<ForecastService, 'getForecastByParkId'>;
  forecastConcurrency: number;
  logger: Pick<Console, 'warn'>;
}

export async function buildTripDetails(
  selections: ParkSelection[],
  {
    parksService,
    forecastService,
    forecastConcurrency,
    logger,
  }: TripBuilderDeps,
): Promise<TripDay[]> {
  if (selections.length === 0) return [];
  const parks = await parksService.getParksByIds(
    selections.map(({ parkId }) => parkId),
  );
  const parksById = new Map(parks.map((park) => [park.parkId, park]));

  const missingIds = selections
    .map(({ parkId }) => parkId)
    .filter((parkId) => !parksById.has(parkId));
  if (missingIds.length > 0) throw new MissingParksError(missingIds);

  const limit = pLimit(forecastConcurrency);
  const forecasts = await Promise.allSettled(
    selections.map(({ parkId, visitDate }) =>
      visitDate === undefined
        ? Promise.resolve(undefined)
        : limit(() => forecastService.getForecastByParkId(parkId, visitDate)),
    ),
  );

  const daysByDate = new Map<string | undefined, TripDay>();
  for (const [index, { parkId, visitDate }] of selections.entries()) {
    const park = parksById.get(parkId)!;
    const forecast = forecasts[index]!;
    if (forecast.status === 'rejected')
      logger.warn(
        `Forecast failed for park ${parkId}; saved an empty forecast:`,
        errorMessage(forecast.reason),
      );
    const day = daysByDate.get(visitDate) ?? {
      ...(visitDate !== undefined && { date: visitDate }),
      parkDetails: [],
      forecastDetails: [],
    };

    day.parkDetails.push({
      parkId,
      parkName: park.name ?? '',
      state: park.state ?? '',
      npsLink: park.npsLink ?? '',
      directions: park.directions ?? '',
    });
    if (visitDate !== undefined) {
      day.forecastDetails.push({
        parkId,
        ...(forecast.status === 'fulfilled' && forecast.value
          ? forecast.value
          : EMPTY_FORECAST),
      });
    }
    daysByDate.set(visitDate, day);
  }

  return [...daysByDate.values()].sort((a, b) =>
    (a.date ?? '').localeCompare(b.date ?? ''),
  );
}
