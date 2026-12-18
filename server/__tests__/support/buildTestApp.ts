import { Router } from 'express';
import type { Express } from 'express';
import { createApp } from '../../src/app.js';
import type { AppDeps, AppRouters } from '../../src/app.js';
import { signedInAuth } from './authStubs.js';

export const buildTestApp = (
  routers: Partial<AppRouters> = {},
  options: Partial<Omit<AppDeps, 'routers'>> = {},
): Express =>
  createApp({
    auth: signedInAuth({ userId: 'test-user', name: 'Test User' }),
    routers: {
      parks: Router(),
      parkFacilities: Router(),
      forecast: Router(),
      trips: Router(),
      favorites: Router(),
      vehicles: Router(),
      plan: Router(),
      recentStarts: Router(),
      ...routers,
    },
    ...options,
  });
