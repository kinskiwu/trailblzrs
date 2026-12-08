import { Router } from 'express';
import type { Express } from 'express';
import { createApp } from '../../src/app.js';
import type { AppDeps, AppRouters } from '../../src/app.js';

export const buildTestApp = (
  routers: Partial<AppRouters> = {},
  options: Partial<Omit<AppDeps, 'routers'>> = {},
): Express =>
  createApp({
    routers: {
      parks: Router(),
      forecast: Router(),
      trips: Router(),
      vehicles: Router(),
      plan: Router(),
      tripRoute: Router(),
      ...routers,
    },
    ...options,
  });
