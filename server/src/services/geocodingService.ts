import axios from 'axios';
import type { Place, PlaceSuggestion } from '../types.js';
import {
  NotFoundError,
  UpstreamUnavailableError,
} from '../utils/httpErrors.js';
import { UPSTREAM_TIMEOUT_MS } from './upstream.js';

const AUTOCOMPLETE_URL = 'https://places.googleapis.com/v1/places:autocomplete';
const PLACE_DETAILS_URL = 'https://places.googleapis.com/v1/places';
const GEOCODE_URL = 'https://maps.googleapis.com/maps/api/geocode/json';
const PLACE_FIELD_MASK = 'id,location,formattedAddress';
const SEARCH_RESULT_LIMIT = 5;

interface AutocompleteResponse {
  suggestions?: {
    placePrediction?: { placeId: string; text: { text: string } };
  }[];
}

interface PlaceDetailsResponse {
  id: string;
  formattedAddress: string;
  location: { latitude: number; longitude: number };
}

interface GeocodeResponse {
  status: string;
  results?: {
    place_id: string;
    formatted_address: string;
    geometry: { location: { lat: number; lng: number } };
  }[];
}

type StatusErrors = Record<number, () => Error>;

export class GeocodingUnavailableError extends UpstreamUnavailableError {
  constructor(reason: string) {
    super(`Geocoding unavailable: ${reason}`);
    this.name = 'GeocodingUnavailableError';
  }
}

export class GeocodingService {
  constructor(
    private apiClient: Pick<typeof axios, 'get' | 'post'>,
    private apiKey: string | undefined,
  ) {}

  async search(
    query: string,
    sessionToken: string,
  ): Promise<PlaceSuggestion[]> {
    const input = query.trim();
    if (!input) return [];

    const { suggestions = [] } = await this.call<AutocompleteResponse>(
      'Google Places',
      (key) =>
        this.apiClient.post(
          AUTOCOMPLETE_URL,
          { input, includedRegionCodes: ['us'], sessionToken },
          { headers: { 'X-Goog-Api-Key': key }, timeout: UPSTREAM_TIMEOUT_MS },
        ),
    );
    return suggestions
      .flatMap(({ placePrediction }) =>
        placePrediction
          ? [
              {
                placeId: placePrediction.placeId,
                label: placePrediction.text.text,
              },
            ]
          : [],
      )
      .slice(0, SEARCH_RESULT_LIMIT);
  }

  async resolve(placeId: string, sessionToken?: string): Promise<Place> {
    const details = await this.call<PlaceDetailsResponse>(
      'Google Places',
      (key) =>
        this.apiClient.get(
          `${PLACE_DETAILS_URL}/${encodeURIComponent(placeId)}`,
          {
            params: { ...(sessionToken && { sessionToken }) },
            headers: {
              'X-Goog-Api-Key': key,
              'X-Goog-FieldMask': PLACE_FIELD_MASK,
            },
            timeout: UPSTREAM_TIMEOUT_MS,
          },
        ),
      { 404: () => new NotFoundError('Place') },
    );
    return {
      placeId: details.id,
      label: details.formattedAddress,
      lat: details.location.latitude,
      lon: details.location.longitude,
    };
  }

  async reverse(lat: number, lon: number): Promise<Place> {
    const { status, results = [] } = await this.call<GeocodeResponse>(
      'Google Geocoding',
      (key) =>
        this.apiClient.get(GEOCODE_URL, {
          params: { latlng: `${lat},${lon}`, key },
          timeout: UPSTREAM_TIMEOUT_MS,
        }),
    );
    if (status !== 'OK' && status !== 'ZERO_RESULTS') {
      throw new GeocodingUnavailableError(
        `Google Geocoding answered ${status}`,
      );
    }
    const [result] = results;
    if (!result) {
      throw new GeocodingUnavailableError(`no place found at ${lat},${lon}`);
    }
    return {
      placeId: result.place_id,
      label: result.formatted_address,
      lat: result.geometry.location.lat,
      lon: result.geometry.location.lng,
    };
  }

  private async call<T>(
    api: string,
    request: (key: string) => Promise<{ data: T }>,
    statusErrors: StatusErrors = {},
  ): Promise<T> {
    if (!this.apiKey) {
      throw new GeocodingUnavailableError('GOOGLE_MAPS_SERVER_KEY is not set');
    }
    try {
      return (await request(this.apiKey)).data;
    } catch (err) {
      // axios errors embed the request config, which carries the key.
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      throw (
        (status && statusErrors[status]?.()) ||
        new GeocodingUnavailableError(
          status ? `${api} answered HTTP ${status}` : `${api} request failed`,
        )
      );
    }
  }
}
