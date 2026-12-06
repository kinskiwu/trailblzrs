import { readFileSync } from 'node:fs';
import { jest } from '@jest/globals';
import { AxiosError, type AxiosRequestConfig } from 'axios';
import {
  RoutingService,
  RoutingUnavailableError,
} from '../src/services/routingService.js';
import { createThrottle } from '../src/utils/throttle.js';
import type { Place } from '../src/types.js';

const osrmTrip = JSON.parse(
  readFileSync(new URL('./fixtures/osrmTrip.json', import.meta.url), 'utf8'),
);

const stubClient = (outcome: { data: unknown } | Error) => {
  const get =
    jest.fn<(url: string, config?: AxiosRequestConfig) => Promise<unknown>>();
  if (outcome instanceof Error) get.mockRejectedValue(outcome);
  else get.mockResolvedValue(outcome);
  return { get, client: { get } as unknown as ApiClient };
};
type ApiClient = ConstructorParameters<typeof RoutingService>[0];

const BASE_URL = 'http://osrm.test';
const points: Place[] = [
  { label: 'Yosemite', lat: 37.8651, lon: -119.5383 },
  { label: 'Sequoia', lat: 36.4864, lon: -118.5551 },
  { label: 'Death Valley', lat: 36.5054, lon: -117.0794 },
  { label: 'Joshua Tree', lat: 33.8734, lon: -115.901 },
];
const passThrough = <T>(fn: () => Promise<T>) => fn();

const serviceReturning = (data: unknown) => {
  const { get, client } = stubClient({ data });
  return { get, service: new RoutingService(client, BASE_URL, passThrough) };
};

describe('RoutingService.optimize', () => {
  test('optimize builds the round-trip URL with lon,lat order and source=first', async () => {
    const { get, service } = serviceReturning(osrmTrip);

    await service.optimize(points, { roundTrip: true });

    const [url, config] = get.mock.calls[0];
    expect(url).toBe(
      `${BASE_URL}/trip/v1/driving/-119.5383,37.8651;-118.5551,36.4864;-117.0794,36.5054;-115.901,33.8734`,
    );
    expect(config?.params).toEqual({
      roundtrip: true,
      source: 'first',
      overview: 'full',
      geometries: 'geojson',
    });
    expect(config?.headers).toMatchObject({ 'User-Agent': 'Trailblzrs/1.0' });
    expect(config?.timeout).toBeGreaterThan(0);
  });

  test('optimize maps waypoint_index to order and legs to durationSec/distanceM', async () => {
    const { service } = serviceReturning(osrmTrip);

    const route = await service.optimize(points, { roundTrip: true });

    expect(route.order).toEqual([0, 3, 1, 2]);
    expect(route.legs).toHaveLength(4);
    expect(route.legs[0]).toEqual({
      durationSec: osrmTrip.trips[0].legs[0].duration,
      distanceM: osrmTrip.trips[0].legs[0].distance,
    });
    expect(route.geometry).toEqual(osrmTrip.trips[0].geometry.coordinates);
  });

  test('optimize one-way sends roundtrip=false&source=first&destination=last', async () => {
    const { get, service } = serviceReturning(osrmTrip);

    await service.optimize(points, { roundTrip: false });

    expect(get.mock.calls[0][1]?.params).toMatchObject({
      roundtrip: false,
      source: 'first',
      destination: 'last',
    });
  });

  test.each([
    ['a non-Ok code', () => serviceReturning({ code: 'NoTrips' }).service],
    [
      'an HTTP error',
      () =>
        new RoutingService(
          stubClient(new AxiosError('503')).client,
          BASE_URL,
          passThrough,
        ),
    ],
  ])('optimize throws RoutingUnavailableError on %s', async (_name, build) => {
    await expect(
      build().optimize(points, { roundTrip: true }),
    ).rejects.toBeInstanceOf(RoutingUnavailableError);
  });
});

test('createThrottle spaces three calls at least 1000 ms apart', async () => {
  jest.useFakeTimers();
  try {
    const throttle = createThrottle(1000);
    const startedAt: number[] = [];
    const call = () =>
      throttle(async () => {
        startedAt.push(Date.now());
      });

    const calls = Promise.all([call(), call(), call()]);
    await jest.advanceTimersByTimeAsync(2500);
    await calls;

    expect(startedAt[1] - startedAt[0]).toBeGreaterThanOrEqual(1000);
    expect(startedAt[2] - startedAt[1]).toBeGreaterThanOrEqual(1000);
  } finally {
    jest.useRealTimers();
  }
});
