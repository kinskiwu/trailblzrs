import { readFileSync } from 'node:fs';
import { jest } from '@jest/globals';
import { AxiosError, type AxiosRequestConfig } from 'axios';
import { LRUCache } from 'lru-cache';
import {
  GeocodingService,
  GeocodingUnavailableError,
  SEARCH_CACHE_OPTIONS,
} from '../src/services/geocodingService.js';
import type { Place } from '../src/types.js';

const fixture = (name: string) =>
  JSON.parse(
    readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'),
  );
const autocomplete = fixture('geoapifyAutocomplete');
const reverseResult = fixture('geoapifyReverse');

type ApiClient = ConstructorParameters<typeof GeocodingService>[0];

const API_KEY = 'secret-key-123';
const passThrough = <T>(fn: () => Promise<T>) => fn();

const stubClient = (outcome: { data: unknown } | Error) => {
  const get =
    jest.fn<(url: string, config?: AxiosRequestConfig) => Promise<unknown>>();
  if (outcome instanceof Error) get.mockRejectedValue(outcome);
  else get.mockResolvedValue(outcome);
  return { get, client: { get } as unknown as ApiClient };
};

const serviceFor = (outcome: { data: unknown } | Error, apiKey = API_KEY) => {
  const { get, client } = stubClient(outcome);
  const service = new GeocodingService(
    client,
    apiKey,
    passThrough,
    new LRUCache<string, Place[]>(SEARCH_CACHE_OPTIONS),
  );
  return { get, service };
};

describe('GeocodingService', () => {
  test('search maps Geoapify results to at most 5 Places with formatted labels', async () => {
    const { get, service } = serviceFor({ data: autocomplete });

    const places = await service.search('denver');

    expect(places).toHaveLength(5);
    expect(places[0]).toEqual({
      label: 'Denver, CO, United States of America',
      lat: 39.7392,
      lon: -104.9903,
    });
    const [url, config] = get.mock.calls[0];
    expect(url).toBe('https://api.geoapify.com/v1/geocode/autocomplete');
    expect(config?.timeout).toBeGreaterThan(0);
    expect(config?.params).toEqual({
      text: 'denver',
      limit: 5,
      filter: 'countrycode:us',
      format: 'json',
      apiKey: API_KEY,
    });
  });

  test('reverse maps the first Geoapify result to a Place', async () => {
    const { get, service } = serviceFor({ data: reverseResult });

    const place = await service.reverse(37.7459, -119.5936);

    expect(place).toEqual({
      label: 'Yosemite Valley, CA 95389, United States of America',
      lat: 37.7459,
      lon: -119.5936,
    });
    expect(get.mock.calls[0][0]).toBe(
      'https://api.geoapify.com/v1/geocode/reverse',
    );
    expect(get.mock.calls[0][1]?.params).toMatchObject({
      lat: 37.7459,
      lon: -119.5936,
      format: 'json',
    });
  });

  test('search never exposes the API key in thrown error messages', async () => {
    const leaky = new AxiosError(
      `Request failed for https://api.geoapify.com/v1/geocode/autocomplete?apiKey=${API_KEY}`,
    );
    const { service } = serviceFor(leaky);

    const failure = await service.search('denver').catch((err: unknown) => err);

    expect(failure).toBeInstanceOf(GeocodingUnavailableError);
    expect(String((failure as Error).message)).not.toContain(API_KEY);
  });

  test('identical searches within 24 h hit the cache, not HTTP', async () => {
    const { get, service } = serviceFor({ data: autocomplete });

    await service.search('Denver');
    await service.search(' denver ');

    expect(get).toHaveBeenCalledTimes(1);
  });

  test('GeocodingService throws GeocodingUnavailableError when GEOAPIFY_API_KEY is missing', async () => {
    const { get, service } = serviceFor({ data: autocomplete }, '');

    await expect(service.search('denver')).rejects.toBeInstanceOf(
      GeocodingUnavailableError,
    );
    await expect(service.reverse(1, 2)).rejects.toBeInstanceOf(
      GeocodingUnavailableError,
    );
    expect(get).not.toHaveBeenCalled();
  });

  test('search throws on a response without results and does not cache it', async () => {
    const { get, service } = serviceFor({ data: { statusCode: 200 } });

    await expect(service.search('denver')).rejects.toBeInstanceOf(
      GeocodingUnavailableError,
    );
    await expect(service.search('denver')).rejects.toBeInstanceOf(
      GeocodingUnavailableError,
    );
    expect(get).toHaveBeenCalledTimes(2);
  });

  test('search returns no places for a blank query without calling Geoapify', async () => {
    const { get, service } = serviceFor({ data: autocomplete });

    expect(await service.search('   ')).toEqual([]);
    expect(get).not.toHaveBeenCalled();
  });
});
