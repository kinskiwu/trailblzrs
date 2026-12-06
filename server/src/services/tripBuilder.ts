import type { Forecast, ParkSelection, TripDay } from '../types.js';
import type { ForecastService } from './forecastService.js';
import type { ParksService } from './parksService.js';

const VISIT_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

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
}

type Validation =
  | { ok: true; selections: ParkSelection[] }
  | { ok: false; message: string };

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0;

function selectionProblem(item: unknown, index: number): string | null {
  const { parkId, visitDate } = (item ?? {}) as Partial<ParkSelection>;
  const label = `parkSelections[${index}]`;
  if (!isNonEmptyString(parkId))
    return `${label}.parkId must be a non-empty string`;
  if (typeof visitDate !== 'string' || !VISIT_DATE_PATTERN.test(visitDate)) {
    return `${label}.visitDate must be YYYY-MM-DD`;
  }
  return null;
}

export function validateParkSelections(input: unknown): Validation {
  if (!Array.isArray(input)) {
    return { ok: false, message: 'parkSelections must be an array' };
  }
  if (input.length === 0)
    return { ok: false, message: 'Add at least one park' };

  for (const [index, item] of input.entries()) {
    const problem = selectionProblem(item, index);
    if (problem) return { ok: false, message: problem };
  }

  const selections = input as ParkSelection[];
  const uniqueParkIds = new Set(selections.map(({ parkId }) => parkId));
  if (uniqueParkIds.size !== selections.length) {
    return { ok: false, message: 'Each park can appear only once' };
  }
  return { ok: true, selections };
}

export async function buildTripDetails(
  selections: ParkSelection[],
  { parksService, forecastService }: TripBuilderDeps,
): Promise<TripDay[]> {
  const parks = await parksService.getParksByIds(
    selections.map(({ parkId }) => parkId),
  );
  const parksById = new Map(parks.map((park) => [park.parkId, park]));

  const missingIds = selections
    .map(({ parkId }) => parkId)
    .filter((parkId) => !parksById.has(parkId));
  if (missingIds.length > 0) throw new MissingParksError(missingIds);

  const forecasts = await Promise.allSettled(
    selections.map(({ parkId, visitDate }) =>
      forecastService.getForecastByParkId(parkId, visitDate),
    ),
  );

  const daysByDate = new Map<string, TripDay>();
  for (const [index, { parkId, visitDate }] of selections.entries()) {
    const park = parksById.get(parkId)!;
    const forecast = forecasts[index]!;
    const day = daysByDate.get(visitDate) ?? {
      date: visitDate,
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
    day.forecastDetails.push({
      parkId,
      ...(forecast.status === 'fulfilled' ? forecast.value : EMPTY_FORECAST),
    });
    daysByDate.set(visitDate, day);
  }

  return [...daysByDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}
