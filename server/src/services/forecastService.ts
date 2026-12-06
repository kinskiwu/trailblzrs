import axios from 'axios';
import { Park } from '../models/parkSchema.js';
import { errorMessage } from '../utils/errorResponses.js';
import type { Forecast } from '../types.js';
import {
  averageHumidity,
  parseDailyForecast,
  utcOffsetMinutes,
  type HumidityReading,
  type NwsPeriod,
} from './forecastParsing.js';

const BASE_URL = 'https://api.weather.gov/points';

export class ForecastService {
  private headers = {
    'User-Agent': '(national-parks-app, contact@myapp.com)',
    Accept: 'application/json',
  };

  constructor(
    private apiClient: Pick<typeof axios, 'get'> = axios,
    private parkModel: Pick<typeof Park, 'findOne'> = Park,
  ) {}

  /**
   * Retrieves the weather forecast for a specific park and date
   * @param {string} parkId - The park's unique identifier
   * @param {string} visitDate - The visit date (YYYY-MM-DD)
   * @returns {Promise<object>} - Forecast data
   */
  async getForecastByParkId(
    parkId: string,
    visitDate: string,
  ): Promise<Forecast> {
    try {
      const park = await this.parkModel.findOne({ parkId });

      if (
        !park ||
        !park.geolocation?.latitude ||
        !park.geolocation?.longitude
      ) {
        throw new Error('Park not found or missing geolocation data');
      }

      return await this.getForecastFromNWSApi(
        park.geolocation.latitude,
        park.geolocation.longitude,
        visitDate,
      );
    } catch (err) {
      console.error('Error fetching forecast:', errorMessage(err));
      throw new Error('Failed to fetch forecast');
    }
  }

  /**
   * Fetches forecast from National Weather Service API
   */
  async getForecastFromNWSApi(
    latitude: number,
    longitude: number,
    visitDate: string,
  ): Promise<Forecast> {
    try {
      const pointsResponse = await this.apiClient.get(
        `${BASE_URL}/${latitude},${longitude}`,
        { headers: this.headers },
      );

      const { forecast, forecastGridData } = pointsResponse.data.properties;
      const [forecastResponse, gridResponse] = await Promise.all([
        this.apiClient.get(forecast, { headers: this.headers }),
        this.apiClient.get(forecastGridData, { headers: this.headers }),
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
      console.error('Failed to fetch forecast:', errorMessage(err));
      throw new Error('Failed to fetch forecast data');
    }
  }
}
