import axios from 'axios';
import { LRUCache } from 'lru-cache';
import { getEnv } from '../config/dotenvConfig.js';
import type { Place } from '../types.js';
import { createThrottle, type Throttle } from '../utils/throttle.js';

getEnv();

const GEOAPIFY_URL = 'https://api.geoapify.com/v1/geocode';
const GEOAPIFY_MIN_INTERVAL_MS = 200;
const SEARCH_RESULT_LIMIT = 5;
const SEARCH_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const SEARCH_CACHE_MAX_ENTRIES = 500;
const REQUEST_TIMEOUT_MS = 8000;
const USER_AGENT = 'Trailblzrs/1.0';

interface GeoapifyResult {
  formatted: string;
  lat: number;
  lon: number;
}

type SearchCache = Pick<LRUCache<string, Place[]>, 'get' | 'set'>;

export class GeocodingUnavailableError extends Error {
  constructor(reason: string) {
    super(`Geocoding unavailable: ${reason}`);
    this.name = 'GeocodingUnavailableError';
  }
}

const toPlace = ({ formatted, lat, lon }: GeoapifyResult): Place => ({
  label: formatted,
  lat,
  lon,
});

export class GeocodingService {
  constructor(
    private apiClient: Pick<typeof axios, 'get'> = axios,
    private apiKey: string | undefined = process.env.GEOAPIFY_API_KEY,
    private throttle: Throttle = createThrottle(GEOAPIFY_MIN_INTERVAL_MS),
    // Geoapify FAQ (geoapify.com/geocoding-api): results may be stored if attribution is kept.
    private searchCache: SearchCache = new LRUCache<string, Place[]>({
      max: SEARCH_CACHE_MAX_ENTRIES,
      ttl: SEARCH_CACHE_TTL_MS,
    }),
  ) {}

  async search(query: string): Promise<Place[]> {
    const text = query.trim();
    if (!text) return [];

    const cacheKey = text.toLowerCase();
    const cached = this.searchCache.get(cacheKey);
    if (cached) return cached;

    const results = await this.request('autocomplete', {
      text,
      limit: SEARCH_RESULT_LIMIT,
      filter: 'countrycode:us',
    });
    const places = results.slice(0, SEARCH_RESULT_LIMIT).map(toPlace);
    this.searchCache.set(cacheKey, places);
    return places;
  }

  async reverse(lat: number, lon: number): Promise<Place> {
    const [result] = await this.request('reverse', { lat, lon });
    if (!result) {
      throw new GeocodingUnavailableError(`no place found at ${lat},${lon}`);
    }
    return toPlace(result);
  }

  private async request(
    endpoint: 'autocomplete' | 'reverse',
    params: Record<string, string | number>,
  ): Promise<GeoapifyResult[]> {
    if (!this.apiKey) {
      throw new GeocodingUnavailableError('GEOAPIFY_API_KEY is not set');
    }
    const { apiKey } = this;
    let results: GeoapifyResult[] | undefined;
    try {
      const response = await this.throttle(() =>
        this.apiClient.get<{ results: GeoapifyResult[] }>(
          `${GEOAPIFY_URL}/${endpoint}`,
          {
            params: { ...params, format: 'json', apiKey },
            headers: { 'User-Agent': USER_AGENT },
            timeout: REQUEST_TIMEOUT_MS,
          },
        ),
      );
      results = response.data.results;
    } catch (err) {
      // axios errors embed the request URL, which carries the key.
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      throw new GeocodingUnavailableError(
        status ? `Geoapify answered HTTP ${status}` : 'Geoapify request failed',
      );
    }

    if (!Array.isArray(results)) {
      throw new GeocodingUnavailableError('Geoapify response had no results');
    }
    return results;
  }
}
