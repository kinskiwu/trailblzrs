import { jest } from '@jest/globals';
import { AxiosError, type AxiosRequestConfig } from 'axios';
import {
  GeocodingService,
  GeocodingUnavailableError,
} from '../src/services/geocodingService.js';
import { UPSTREAM_TIMEOUT_MS } from '../src/services/upstream.js';
import { NotFoundError } from '../src/utils/httpErrors.js';
import { loadFixture } from './fixtures/loadFixture.js';

const autocomplete = loadFixture<{ suggestions: unknown[] }>(
  'placesAutocomplete.json',
);
const placeDetails = loadFixture<unknown>('placeDetails.json');
const geocodeReverse = loadFixture<{ results: unknown[]; status: string }>(
  'geocodeReverse.json',
);

type ApiClient = ConstructorParameters<typeof GeocodingService>[0];

const API_KEY = 'test-key';
const SESSION_TOKEN = '3f1c1d0e-8a57-4d5e-9d0b-2f3c4b5a6d7e';
const AUTOCOMPLETE_URL = 'https://places.googleapis.com/v1/places:autocomplete';
const DETAILS_URL = 'https://places.googleapis.com/v1/places';
const GEOCODE_URL = 'https://maps.googleapis.com/maps/api/geocode/json';
const SEARCH_TEXT_URL = 'https://places.googleapis.com/v1/places:searchText';

type Outcome = { data: unknown } | Error;

const stubClient = (outcome: Outcome) => {
  const get =
    jest.fn<(url: string, config?: AxiosRequestConfig) => Promise<unknown>>();
  const post =
    jest.fn<
      (
        url: string,
        body?: unknown,
        config?: AxiosRequestConfig,
      ) => Promise<unknown>
    >();
  for (const call of [get, post]) {
    if (outcome instanceof Error) call.mockRejectedValue(outcome);
    else call.mockResolvedValue(outcome);
  }
  return { get, post, client: { get, post } as unknown as ApiClient };
};

const serviceFor = (outcome: Outcome, apiKey: string | undefined = API_KEY) => {
  const { get, post, client } = stubClient(outcome);
  return { get, post, service: new GeocodingService(client, apiKey) };
};

const httpError = (status: number, message = `status code ${status}`) =>
  Object.assign(new AxiosError(message), { response: { status } });

describe('GeocodingService.search', () => {
  test('posts the query, region and session token with the key and timeout', async () => {
    const { post, service } = serviceFor({ data: autocomplete });

    await service.search('zion', SESSION_TOKEN);

    expect(UPSTREAM_TIMEOUT_MS).toBe(8000);
    expect(post).toHaveBeenCalledWith(
      AUTOCOMPLETE_URL,
      {
        input: 'zion',
        includedRegionCodes: ['us'],
        sessionToken: SESSION_TOKEN,
      },
      expect.objectContaining({
        timeout: 8000,
        headers: expect.objectContaining({ 'X-Goog-Api-Key': API_KEY }),
      }),
    );
  });

  test('maps place predictions to suggestions, skips query predictions and cuts to 5', async () => {
    const { service } = serviceFor({ data: autocomplete });

    const suggestions = await service.search('zion', SESSION_TOKEN);

    expect(suggestions).toHaveLength(5);
    expect(suggestions[0]).toEqual({
      placeId: 'ChIJplace0',
      label: 'Zion National Park, Zion Park Boulevard, Springdale, UT, USA',
    });
    expect(suggestions.map((s) => s.placeId)).toEqual([
      'ChIJplace0',
      'ChIJplace1',
      'ChIJplace2',
      'ChIJplace3',
      'ChIJplace4',
    ]);
  });

  test('returns no suggestions when the body has none', async () => {
    const { service } = serviceFor({ data: {} });

    expect(await service.search('zion', SESSION_TOKEN)).toEqual([]);
  });

  test('returns no suggestions for a blank query without a call', async () => {
    const { post, service } = serviceFor({ data: autocomplete });

    expect(await service.search('   ', SESSION_TOKEN)).toEqual([]);
    expect(post).not.toHaveBeenCalled();
  });

  test('keeps no cache: two identical searches call post twice', async () => {
    const { post, service } = serviceFor({ data: autocomplete });

    await service.search('zion', SESSION_TOKEN);
    await service.search('zion', SESSION_TOKEN);

    expect(post).toHaveBeenCalledTimes(2);
  });

  test('throws GeocodingUnavailableError when Google fails', async () => {
    const { service } = serviceFor(httpError(429));

    await expect(service.search('zion', SESSION_TOKEN)).rejects.toBeInstanceOf(
      GeocodingUnavailableError,
    );
  });

  test('never exposes the key in the thrown error', async () => {
    const leaky = new AxiosError(
      `Request failed for ${AUTOCOMPLETE_URL}?key=${API_KEY}`,
      undefined,
      { url: `${AUTOCOMPLETE_URL}?key=${API_KEY}` } as never,
    );
    const { service } = serviceFor(leaky);

    const failure = await service
      .search('zion', SESSION_TOKEN)
      .catch((err: unknown) => err);

    expect(failure).toBeInstanceOf(GeocodingUnavailableError);
    expect((failure as Error).message).not.toContain(API_KEY);
  });
});

describe('GeocodingService.resolve', () => {
  test('gets the place with the field mask, key and session token', async () => {
    const { get, service } = serviceFor({ data: placeDetails });

    const place = await service.resolve('ChIJabc', SESSION_TOKEN);

    expect(place).toEqual({
      placeId: 'ChIJabc',
      label: 'Zion National Park, Springdale, UT 84767, USA',
      lat: 37.2982,
      lon: -113.0263,
    });
    expect(get).toHaveBeenCalledWith(`${DETAILS_URL}/ChIJabc`, {
      params: { sessionToken: SESSION_TOKEN },
      headers: {
        'X-Goog-Api-Key': API_KEY,
        'X-Goog-FieldMask': 'id,location,formattedAddress',
      },
      timeout: 8000,
    });
  });

  test('sends no sessionToken param without a token', async () => {
    const { get, service } = serviceFor({ data: placeDetails });

    await service.resolve('ChIJabc');

    expect(get.mock.calls[0]?.[1]?.params).not.toHaveProperty('sessionToken');
  });

  test('encodes a place id that holds a slash', async () => {
    const { get, service } = serviceFor({ data: placeDetails });

    await service.resolve('a/b');

    expect(get.mock.calls[0]?.[0]).toBe(`${DETAILS_URL}/a%2Fb`);
  });

  test('throws NotFoundError for a Google 404', async () => {
    const { service } = serviceFor(httpError(404));

    const failure = await service.resolve('nope').catch((err: unknown) => err);

    expect(failure).toBeInstanceOf(NotFoundError);
    expect((failure as Error).message).toBe('Place not found');
  });

  test.each([400, 403, 429, 500])(
    'throws GeocodingUnavailableError for a Google %i',
    async (status) => {
      const { service } = serviceFor(httpError(status));

      await expect(service.resolve('ChIJabc')).rejects.toBeInstanceOf(
        GeocodingUnavailableError,
      );
    },
  );

  test('never exposes the key in the thrown error', async () => {
    const leaky = httpError(
      403,
      `Request failed for ${DETAILS_URL}?key=${API_KEY}`,
    );
    const { service } = serviceFor(leaky);

    const failure = await service
      .resolve('ChIJabc')
      .catch((err: unknown) => err);

    expect((failure as Error).message).not.toContain(API_KEY);
  });
});

describe('GeocodingService.reverse', () => {
  test('gets the geocode with latlng and key and maps the first result', async () => {
    const { get, service } = serviceFor({ data: geocodeReverse });

    const place = await service.reverse(37.2, -112.9);

    expect(place).toEqual({
      placeId: 'ChIJrev',
      label: 'Zion National Park, Springdale, UT 84767, USA',
      lat: 37.2004,
      lon: -112.9003,
    });
    expect(get).toHaveBeenCalledWith(
      GEOCODE_URL,
      expect.objectContaining({
        params: { latlng: '37.2,-112.9', key: API_KEY },
        timeout: 8000,
      }),
    );
  });

  test('throws GeocodingUnavailableError for ZERO_RESULTS', async () => {
    const { service } = serviceFor({
      data: { results: [], status: 'ZERO_RESULTS' },
    });

    const failure = await service
      .reverse(37.2, -112.9)
      .catch((err: unknown) => err);

    expect(failure).toBeInstanceOf(GeocodingUnavailableError);
    expect((failure as Error).message).toContain(
      'no place found at 37.2,-112.9',
    );
  });

  test.each([
    'OVER_QUERY_LIMIT',
    'OVER_DAILY_LIMIT',
    'REQUEST_DENIED',
    'UNKNOWN_ERROR',
  ])(
    'throws GeocodingUnavailableError for %s and never repeats error_message',
    async (status) => {
      const { service } = serviceFor({
        data: {
          results: [],
          status,
          error_message: `The provided API key is invalid: ${API_KEY}`,
        },
      });

      const failure = await service.reverse(1, 2).catch((err: unknown) => err);

      expect(failure).toBeInstanceOf(GeocodingUnavailableError);
      expect((failure as Error).message).toContain(
        `Google Geocoding answered ${status}`,
      );
      expect((failure as Error).message).not.toContain(API_KEY);
      expect((failure as Error).message).not.toContain('invalid');
    },
  );

  test('never exposes the key when the request fails', async () => {
    const leaky = new AxiosError(
      `Request failed for ${GEOCODE_URL}?key=${API_KEY}`,
      undefined,
      { url: `${GEOCODE_URL}?key=${API_KEY}` } as never,
    );
    const { service } = serviceFor(leaky);

    const failure = await service.reverse(1, 2).catch((err: unknown) => err);

    expect(failure).toBeInstanceOf(GeocodingUnavailableError);
    expect((failure as Error).message).not.toContain(API_KEY);
  });
});

describe('GeocodingService.findPlaceId', () => {
  test('posts an IDs-only text search near the point and returns the first place', async () => {
    const { post, service } = serviceFor({
      data: { places: [{ id: 'ChIJzion' }, { id: 'ChIJother' }] },
    });

    const placeId = await service.findPlaceId('Zion National Park', {
      lat: 37.3,
      lon: -113.03,
    });

    expect(placeId).toBe('ChIJzion');
    expect(post).toHaveBeenCalledWith(
      SEARCH_TEXT_URL,
      {
        textQuery: 'Zion National Park',
        pageSize: 1,
        locationRestriction: {
          rectangle: {
            low: { latitude: 36.8, longitude: -113.53 },
            high: { latitude: 37.8, longitude: -112.53 },
          },
        },
      },
      {
        headers: { 'X-Goog-Api-Key': API_KEY, 'X-Goog-FieldMask': 'places.id' },
        timeout: UPSTREAM_TIMEOUT_MS,
      },
    );
  });

  test.each([
    ['no places key', {}],
    ['an empty list', { places: [] }],
  ])('finds no place when Google returns %s', async (_case, data) => {
    const { service } = serviceFor({ data });

    await expect(
      service.findPlaceId('Nowhere', { lat: 1, lon: 2 }),
    ).resolves.toBeUndefined();
  });
});

describe('GeocodingService without a key', () => {
  test('every method throws GeocodingUnavailableError and makes no call', async () => {
    const { get, post, service } = serviceFor({ data: autocomplete }, '');

    const failures = await Promise.all([
      service.search('zion', SESSION_TOKEN).catch((err: unknown) => err),
      service.resolve('ChIJabc').catch((err: unknown) => err),
      service.reverse(1, 2).catch((err: unknown) => err),
      service
        .findPlaceId('Zion', { lat: 1, lon: 2 })
        .catch((err: unknown) => err),
    ]);

    for (const failure of failures) {
      expect(failure).toBeInstanceOf(GeocodingUnavailableError);
      expect((failure as Error).message).toContain(
        'GOOGLE_MAPS_SERVER_KEY is not set',
      );
    }
    expect(get).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });
});
