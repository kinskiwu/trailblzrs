import type axios from 'axios';
import type { LRUCache } from 'lru-cache';
import type { Park } from '../models/parkModel.js';
import { NotFoundError, UpstreamUnavailableError } from '../errors.js';
import type { Forecast } from '../types.js';
import {
  averageHumidity,
  parseDailyForecast,
  utcOffsetMinutes,
  type HumidityReading,
  type NwsPeriod,
} from './forecastParsing.js';
import { UPSTREAM_TIMEOUT_MS } from './upstream.js';

const BASE_URL = 'https://api.weather.gov/points';

export const NWS_USER_AGENT =
  '(Trailblzrs, https://github.com/kinskiwu/Trailblzrs)';

export interface NwsPoints {
  forecast: string;
  forecastGridData: string;
}

export class ForecastService {
  private requestConfig = {
    headers: { 'User-Agent': NWS_USER_AGENT, Accept: 'application/json' },
    timeout: UPSTREAM_TIMEOUT_MS,
  };

  constructor(
    private apiClient: Pick<typeof axios, 'get'>,
    private parkModel: Pick<typeof Park, 'findOne'>,
    private pointsCache: Pick<LRUCache<string, NwsPoints>, 'get' | 'set'>,
  ) {}

  async getForecastByParkId(
    parkId: string,
    visitDate: string,
  ): Promise<Forecast> {
    const park = await this.parkModel.findOne({ parkId });

    if (!park) throw new NotFoundError('Park');
    if (!park.geolocation?.latitude || !park.geolocation?.longitude) {
      throw new NotFoundError('Park location');
    }

    return this.getForecastFromNWSApi(
      park.geolocation.latitude,
      park.geolocation.longitude,
      visitDate,
    );
  }

  async getForecastFromNWSApi(
    latitude: number,
    longitude: number,
    visitDate: string,
  ): Promise<Forecast> {
    try {
      const { forecast, forecastGridData } = await this.getPoints(
        latitude,
        longitude,
      );
      const [forecastResponse, gridResponse] = await Promise.all([
        this.apiClient.get(forecast, this.requestConfig),
        this.apiClient.get(forecastGridData, this.requestConfig),
      ]);

      const periods: NwsPeriod[] = forecastResponse.data.properties.periods;
      const readings: HumidityReading[] =
        gridResponse.data.properties.relativeHumidity.values;
      const offsetMinutes = utcOffsetMinutes(periods[0]?.startTime ?? '');

      return {
        ...parseDailyForecast(periods, visitDate),
        humidity: averageHumidity(readings, visitDate, offsetMinutes),
      };
    } catch (err) {
      throw new UpstreamUnavailableError('Failed to fetch forecast data', {
        cause: err,
      });
    }
  }

  private async getPoints(
    latitude: number,
    longitude: number,
  ): Promise<NwsPoints> {
    const key = `${latitude},${longitude}`;
    const cached = this.pointsCache.get(key);
    if (cached) return cached;

    const response = await this.apiClient.get(
      `${BASE_URL}/${key}`,
      this.requestConfig,
    );
    const { forecast, forecastGridData } = response.data.properties;
    const points = { forecast, forecastGridData };
    this.pointsCache.set(key, points);
    return points;
  }
}
