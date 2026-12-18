import { Router } from 'express';
import { jest } from '@jest/globals';
import type { AppRouters } from '../src/app.js';
import { createRateLimits } from '../src/middleware/rateLimits.js';
import { buildRouters, type RouterDeps } from '../src/buildRouters.js';

const ROUTER_KEYS = Object.keys({
  parks: true,
  parkFacilities: true,
  forecast: true,
  trips: true,
  favorites: true,
  vehicles: true,
  plan: true,
  recentStarts: true,
} satisfies Record<keyof AppRouters, true>);

const stubDeps = (): RouterDeps => ({
  config: { npsApiKey: 'stub-nps-key', googleMapsServerKey: 'stub-maps-key' },
  http: { get: jest.fn(), post: jest.fn() } as unknown as RouterDeps['http'],
  models: {
    park: {} as RouterDeps['models']['park'],
    parkFacilities: {} as RouterDeps['models']['parkFacilities'],
    campground: {} as RouterDeps['models']['campground'],
    trip: {} as RouterDeps['models']['trip'],
    favorite: {} as RouterDeps['models']['favorite'],
  },
  now: () => 0,
  clock: { now: () => 0 },
  logger: { warn: jest.fn() },
  limits: createRateLimits(),
});

describe('buildRouters', () => {
  test('builds a router for every AppRouters key', () => {
    const routers = buildRouters(stubDeps());

    expect(Object.keys(routers).sort()).toEqual([...ROUTER_KEYS].sort());
    for (const router of Object.values(routers)) {
      expect(router).toBeInstanceOf(Router);
    }
  });
});
