import { jest } from '@jest/globals';
import { AxiosError, type AxiosRequestConfig } from 'axios';
import {
  RoutingService,
  RoutingUnavailableError,
} from '../src/services/routingService.js';
import { UPSTREAM_TIMEOUT_MS } from '../src/services/upstream.js';
import type { LatLon } from '../src/types.js';
import { loadFixture } from './fixtures/loadFixture.js';

const routesCompute = loadFixture<RoutesResponse>('routesCompute.json');
const routesDirections = loadFixture<RoutesResponse>('routesDirections.json');

interface RoutesResponse {
  routes: {
    legs: unknown[];
    polyline: { geoJsonLinestring: { coordinates: [number, number][] } };
  }[];
}

type ApiClient = ConstructorParameters<typeof RoutingService>[0];

const ROUTES_URL = 'https://routes.googleapis.com/directions/v2:computeRoutes';
const API_KEY = 'test-key';
const PLAN_MASK =
  'routes.legs.duration,routes.legs.distanceMeters,routes.polyline.geoJsonLinestring,routes.optimizedIntermediateWaypointIndex';
const REOPEN_MASK =
  'routes.legs.duration,routes.legs.distanceMeters,routes.polyline.geoJsonLinestring';

const stubClient = (outcome: { data: unknown } | Error) => {
  const post =
    jest.fn<
      (
        url: string,
        body: unknown,
        config?: AxiosRequestConfig,
      ) => Promise<unknown>
    >();
  if (outcome instanceof Error) post.mockRejectedValue(outcome);
  else post.mockResolvedValue(outcome);
  return { post, client: { post } as unknown as ApiClient };
};

const serviceReturning = (data: unknown, apiKey: string | undefined) => {
  const { post, client } = stubClient({ data });
  return { post, service: new RoutingService(client, apiKey) };
};
const keyedServiceReturning = (data: unknown) =>
  serviceReturning(data, API_KEY);

const latLng = ({ lat, lon }: LatLon) => ({
  location: { latLng: { latitude: lat, longitude: lon } },
});

const start: LatLon = { lat: 36.17, lon: -115.14 };
const end: LatLon = { lat: 40.76, lon: -111.89 };
const parks: LatLon[] = [
  { lat: 38.29, lon: -111.26 },
  { lat: 37.2, lon: -112.98 },
  { lat: 37.59, lon: -112.19 },
];

describe('RoutingService.optimize', () => {
  test('posts to Routes with the key, the plan mask and the timeout', async () => {
    const { post, service } = keyedServiceReturning(routesCompute);

    await service.optimize([start, ...parks], { roundTrip: true });

    const [url, , config] = post.mock.calls[0]!;
    expect(url).toBe(ROUTES_URL);
    expect(config?.headers).toMatchObject({
      'X-Goog-Api-Key': API_KEY,
      'X-Goog-FieldMask': PLAN_MASK,
    });
    expect(config?.timeout).toBe(8000);
    expect(UPSTREAM_TIMEOUT_MS).toBe(8000);
  });

  test('round trip sends the start as origin and destination and the parks as intermediates', async () => {
    const { post, service } = keyedServiceReturning(routesCompute);

    await service.optimize([start, ...parks], { roundTrip: true });

    expect(post.mock.calls[0]![1]).toEqual({
      origin: latLng(start),
      destination: latLng(start),
      intermediates: parks.map(latLng),
      optimizeWaypointOrder: true,
      travelMode: 'DRIVE',
      routingPreference: 'TRAFFIC_UNAWARE',
      polylineEncoding: 'GEO_JSON_LINESTRING',
    });
  });

  test('one-way sends the last point as destination and leaves it out of the intermediates', async () => {
    const { post, service } = keyedServiceReturning(routesCompute);

    await service.optimize([start, ...parks, end], { roundTrip: false });

    expect(post.mock.calls[0]![1]).toMatchObject({
      origin: latLng(start),
      destination: latLng(end),
      intermediates: parks.map(latLng),
    });
  });

  test('maps the optimized index to input indices for a round trip', async () => {
    const { service } = keyedServiceReturning(routesCompute);

    const route = await service.optimize([start, ...parks], {
      roundTrip: true,
    });

    expect(route.order).toEqual([0, 3, 1, 2]);
  });

  test('maps the optimized index to input indices for a one-way trip, ending on the end', async () => {
    const { service } = keyedServiceReturning(routesCompute);

    const route = await service.optimize([start, ...parks, end], {
      roundTrip: false,
    });

    expect(route.order).toEqual([0, 3, 1, 2, 4]);
  });

  test('reads legs as seconds and metres and the geometry as longitude, latitude pairs', async () => {
    const { service } = keyedServiceReturning(routesCompute);

    const route = await service.optimize([start, ...parks], {
      roundTrip: true,
    });

    expect(route.legs).toHaveLength(4);
    expect(route.legs[0]).toEqual({ durationSec: 1234, distanceM: 5000 });
    expect(route.geometry).toEqual(
      routesCompute.routes[0]!.polyline.geoJsonLinestring.coordinates,
    );
  });

  test('treats a leg with no distance or duration as zero, because Google omits zero values', async () => {
    const { service } = keyedServiceReturning({
      routes: [
        {
          legs: [{}, { duration: '60s', distanceMeters: 1000 }],
          polyline: { geoJsonLinestring: { coordinates: [] } },
        },
      ],
    });

    const route = await service.optimize([start, parks[0]!], {
      roundTrip: true,
    });

    expect(route.legs).toEqual([
      { durationSec: 0, distanceM: 0 },
      { durationSec: 60, distanceM: 1000 },
    ]);
  });

  test.each([
    ['round trip', true, [0, 1]],
    ['one-way trip', false, [0, 1, 2]],
  ])(
    'one intermediate with no optimized index keeps input order on a %s',
    async (_name, roundTrip, order) => {
      const route = await keyedServiceReturning({
        routes: [
          {
            legs: [],
            polyline: { geoJsonLinestring: { coordinates: [] } },
          },
        ],
      }).service.optimize(
        roundTrip ? [start, parks[0]!] : [start, parks[0]!, end],
        { roundTrip },
      );

      expect(route.order).toEqual(order);
    },
  );

  test('one intermediate with an index of [0], as Google answers live, keeps input order', async () => {
    const route = await keyedServiceReturning({
      routes: [
        {
          legs: [],
          polyline: { geoJsonLinestring: { coordinates: [] } },
          optimizedIntermediateWaypointIndex: [0],
        },
      ],
    }).service.optimize([start, parks[0]!], { roundTrip: true });

    expect(route.order).toEqual([0, 1]);
  });

  test('three intermediates with no optimized index throw RoutingUnavailableError', async () => {
    const { routes } = routesCompute;
    const withoutIndex = {
      routes: [{ ...routes[0], optimizedIntermediateWaypointIndex: undefined }],
    };

    await expect(
      keyedServiceReturning(withoutIndex).service.optimize([start, ...parks], {
        roundTrip: true,
      }),
    ).rejects.toBeInstanceOf(RoutingUnavailableError);
  });

  test('a response with no routes throws RoutingUnavailableError', async () => {
    await expect(
      keyedServiceReturning({}).service.optimize([start, ...parks], {
        roundTrip: true,
      }),
    ).rejects.toBeInstanceOf(RoutingUnavailableError);
  });

  test('a route with no legs or polyline throws RoutingUnavailableError', async () => {
    await expect(
      keyedServiceReturning({ routes: [{}] }).service.optimize(
        [start, parks[0]!],
        { roundTrip: true },
      ),
    ).rejects.toBeInstanceOf(RoutingUnavailableError);
  });

  test('an HTTP failure throws RoutingUnavailableError naming the status and never the key', async () => {
    const failure = new AxiosError(
      'boom',
      'ERR_BAD_REQUEST',
      { headers: { 'X-Goog-Api-Key': API_KEY } } as never,
      undefined,
      { status: 403 } as never,
    );
    const service = new RoutingService(stubClient(failure).client, API_KEY);

    const error = await service
      .optimize([start, ...parks], { roundTrip: true })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(RoutingUnavailableError);
    expect((error as Error).message).toContain(
      'Google Routes answered HTTP 403',
    );
    expect((error as Error).message).not.toContain(API_KEY);
  });

  test('a failure with no response throws RoutingUnavailableError without the key', async () => {
    const service = new RoutingService(
      stubClient(new Error(`timeout calling with ${API_KEY}`)).client,
      API_KEY,
    );

    const error = await service
      .optimize([start, ...parks], { roundTrip: true })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(RoutingUnavailableError);
    expect((error as Error).message).not.toContain(API_KEY);
  });

  test('without a key it throws and never calls Google', async () => {
    const { post, service } = serviceReturning(routesCompute, undefined);

    await expect(
      service.optimize([start, ...parks], { roundTrip: true }),
    ).rejects.toThrow('GOOGLE_MAPS_SERVER_KEY is not set');
    expect(post).not.toHaveBeenCalled();
  });
});

describe('RoutingService.directions', () => {
  const waypoints = [{ placeId: 'S' }, { lat: 1, lon: 2 }, { placeId: 'S' }];

  test('sends place IDs and coordinates in the given order, with no optimization', async () => {
    const { post, service } = keyedServiceReturning(routesDirections);

    await service.directions(waypoints);

    const [url, body, config] = post.mock.calls[0]!;
    expect(url).toBe(ROUTES_URL);
    expect(body).toEqual({
      origin: { placeId: 'S' },
      destination: { placeId: 'S' },
      intermediates: [latLng({ lat: 1, lon: 2 })],
      travelMode: 'DRIVE',
      routingPreference: 'TRAFFIC_UNAWARE',
      polylineEncoding: 'GEO_JSON_LINESTRING',
    });
    expect(body).not.toHaveProperty('optimizeWaypointOrder');
    expect(config?.headers).toMatchObject({
      'X-Goog-Api-Key': API_KEY,
      'X-Goog-FieldMask': REOPEN_MASK,
    });
    expect(config?.timeout).toBe(8000);
  });

  test('returns the legs and geometry', async () => {
    const { service } = keyedServiceReturning(routesDirections);

    const route = await service.directions(waypoints);

    expect(route.legs).toEqual([
      { durationSec: 600, distanceM: 12000 },
      { durationSec: 900, distanceM: 18000 },
    ]);
    expect(route.geometry).toEqual(
      routesDirections.routes[0]!.polyline.geoJsonLinestring.coordinates,
    );
  });

  test('a response with no routes throws RoutingUnavailableError', async () => {
    await expect(
      keyedServiceReturning({}).service.directions(waypoints),
    ).rejects.toBeInstanceOf(RoutingUnavailableError);
  });

  test('a route with no legs or polyline throws RoutingUnavailableError', async () => {
    await expect(
      keyedServiceReturning({ routes: [{}] }).service.directions(waypoints),
    ).rejects.toBeInstanceOf(RoutingUnavailableError);
  });

  test('without a key it throws and never calls Google', async () => {
    const { post, service } = serviceReturning(routesDirections, undefined);

    await expect(service.directions(waypoints)).rejects.toThrow(
      'GOOGLE_MAPS_SERVER_KEY is not set',
    );
    expect(post).not.toHaveBeenCalled();
  });
});
