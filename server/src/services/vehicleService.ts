import axios from 'axios';
import { LRUCache } from 'lru-cache';
import type { Perf } from 'lru-cache';
import type { BodyType, FuelPrices, MenuItem, VehicleSpec } from '../types.js';
import {
  NotFoundError,
  UpstreamUnavailableError,
} from '../utils/httpErrors.js';
import { UPSTREAM_TIMEOUT_MS } from './upstream.js';

const BASE_URL = 'https://www.fueleconomy.gov/ws/rest';
const MAX_CACHED_ENTRIES = 1000;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const MENU_TTL_MS = 7 * DAY_MS;
const VEHICLE_TTL_MS = 30 * DAY_MS;
const FUEL_PRICES_TTL_MS = 12 * HOUR_MS;

interface RawMenu {
  menuItem: MenuItem | MenuItem[];
}

interface RawVehicle {
  id: string;
  year: string;
  make: string;
  model: string;
  VClass: string;
  fuelType: string;
  comb08: string;
  city08: string;
  highway08: string;
}

type RawFuelPrices = Record<keyof FuelPrices, string>;

const BODY_TYPE_RULES: [RegExp, BodyType][] = [
  [/minivan/i, 'minivan'],
  [/pickup/i, 'pickup'],
  [/sport utility/i, 'suv'],
  [/station wagon/i, 'wagon'],
  [/\bvans?\b/i, 'van'],
  [/two seaters|minicompact/i, 'coupe'],
];

export const bodyTypeFromClass = (vehicleClass: string): BodyType =>
  BODY_TYPE_RULES.find(([pattern]) => pattern.test(vehicleClass))?.[1] ??
  'sedan';

export class UpstreamNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UpstreamNotFoundError';
  }
}

const toPositiveNumber = (value: string, field: string): number => {
  const number = Number(value);
  if (value.trim() === '' || !(number > 0)) {
    throw new UpstreamUnavailableError(
      `fueleconomy.gov returned an invalid ${field}`,
    );
  }
  return number;
};

export class VehicleService {
  private cache: LRUCache<string, object>;

  constructor(
    private apiClient: Pick<typeof axios, 'get'>,
    clock: Perf,
  ) {
    this.cache = new LRUCache({
      max: MAX_CACHED_ENTRIES,
      perf: clock,
      ttlResolution: 0, // the default reuses one clock reading for 1 ms
    });
  }

  getYears(): Promise<MenuItem[]> {
    return this.getMenu('year');
  }

  getMakes(year: string): Promise<MenuItem[]> {
    return this.getMenu('make', { year });
  }

  getModels(year: string, make: string): Promise<MenuItem[]> {
    return this.getMenu('model', { year, make });
  }

  getOptions(year: string, make: string, model: string): Promise<MenuItem[]> {
    return this.getMenu('options', { year, make, model });
  }

  getVehicle(vehicleId: number): Promise<VehicleSpec> {
    return this.cached(`vehicle/${vehicleId}`, VEHICLE_TTL_MS, async () => {
      const raw = await this.fetch<RawVehicle>(`vehicle/${vehicleId}`).catch(
        (error) => {
          throw error instanceof UpstreamNotFoundError
            ? new NotFoundError('Vehicle')
            : error;
        },
      );
      return {
        vehicleId,
        label: `${raw.year} ${raw.make} ${raw.model}`,
        mpg: toPositiveNumber(raw.comb08, 'comb08'),
        cityMpg: toPositiveNumber(raw.city08, 'city08'),
        highwayMpg: toPositiveNumber(raw.highway08, 'highway08'),
        fuelType: raw.fuelType,
        vehicleClass: raw.VClass,
        bodyType: bodyTypeFromClass(raw.VClass),
      };
    });
  }

  getFuelPrices(): Promise<FuelPrices> {
    return this.cached('fuelprices', FUEL_PRICES_TTL_MS, async () => {
      const raw = await this.fetchRequired<RawFuelPrices>('fuelprices');
      return {
        regular: toPositiveNumber(raw.regular, 'regular'),
        midgrade: toPositiveNumber(raw.midgrade, 'midgrade'),
        premium: toPositiveNumber(raw.premium, 'premium'),
        diesel: toPositiveNumber(raw.diesel, 'diesel'),
      };
    });
  }

  private getMenu(
    menu: string,
    params: Record<string, string> = {},
  ): Promise<MenuItem[]> {
    const key = `menu/${menu}?${new URLSearchParams(params)}`;
    return this.cached(key, MENU_TTL_MS, async () => {
      const raw = await this.fetchRequired<RawMenu | null>(
        `vehicle/menu/${menu}`,
        params,
      );
      if (!raw) return [];
      return [raw.menuItem].flat().map(({ text, value }) => ({ text, value }));
    });
  }

  private async cached<T extends object>(
    key: string,
    ttl: number,
    load: () => Promise<T>,
  ): Promise<T> {
    const hit = this.cache.get(key);
    if (hit !== undefined) return hit as T;

    const value = await load();
    this.cache.set(key, value, { ttl });
    return value;
  }

  private fetchRequired<T>(
    path: string,
    params?: Record<string, string>,
  ): Promise<T> {
    return this.fetch<T>(path, params).catch((error) => {
      throw error instanceof UpstreamNotFoundError
        ? new UpstreamUnavailableError(error.message, { cause: error })
        : error;
    });
  }

  private async fetch<T>(
    path: string,
    params?: Record<string, string>,
  ): Promise<T> {
    try {
      const { data } = await this.apiClient.get<T>(`${BASE_URL}/${path}`, {
        params,
        headers: { Accept: 'application/json' },
        timeout: UPSTREAM_TIMEOUT_MS,
      });
      return data;
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        throw new UpstreamNotFoundError('fueleconomy.gov has no such record');
      }
      throw new UpstreamUnavailableError('fueleconomy.gov is unavailable', {
        cause: error,
      });
    }
  }
}
