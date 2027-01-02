import { join } from 'node:path';
import compression from 'compression';
import express from 'express';
import type { Express, Router } from 'express';
import cors from 'cors';
import { toNodeHandler } from 'better-auth/node';
import type { AuthPort } from './auth.js';
import { createRateLimits } from './middleware/rateLimits.js';
import { requireSession } from './middleware/requireSession.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFoundError } from './errors.js';

export interface AppRouters {
  parks: Router;
  parkFacilities: Router;
  forecast: Router;
  trips: Router;
  favorites: Router;
  vehicles: Router;
  plan: Router;
  recentStarts: Router;
}

export interface AppDeps {
  auth: AuthPort;
  routers: AppRouters;
  clientDist?: string;
  corsOrigin?: string;
}

export const createApp = ({
  auth,
  routers,
  clientDist,
  corsOrigin,
}: AppDeps): Express => {
  const app = express();

  app.use(compression());

  if (corsOrigin) app.use(cors({ origin: [corsOrigin] }));
  // A bodiless sign-out has no content type; parsing it to {} makes Better Auth answer 415.
  app.use(
    '/api/auth',
    express.json({
      limit: '10kb',
      type: (req) => 'content-type' in req.headers,
    }),
  );
  app.all('/api/auth/*splat', toNodeHandler(auth));
  app.use(express.json());

  app.get('/api/health', (_, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api', requireSession(auth));

  const limits = createRateLimits();
  app.use('/api/geocode', limits.geocode);
  app.use('/api/plan', limits.plan);
  app.put('/api/me/favorites/:parkId', limits.favoriteWrites);
  app.delete('/api/me/favorites/:parkId', limits.favoriteWrites);

  app.use('/api/parks', routers.parks);
  app.use('/api/parks/:parkId/facilities', routers.parkFacilities);
  app.use('/api/forecast', routers.forecast);
  app.use('/api/trips', routers.trips);
  app.use('/api/me/favorites', routers.favorites);
  app.use('/api', routers.vehicles);
  app.use('/api', routers.plan);
  app.use('/api', routers.recentStarts);

  app.use('/api', (req, res) => {
    const error = notFoundError('Endpoint');
    error.details = `${req.method} ${req.originalUrl} is not a valid endpoint`;

    res.status(error.status).json({
      success: false,
      message: error.message,
      details: error.details,
    });
  });

  if (clientDist) {
    // Vite names these files by content hash, so a cached copy never goes stale.
    app.use(
      '/assets',
      express.static(join(clientDist, 'assets'), {
        maxAge: '1y',
        immutable: true,
      }),
    );
    app.use(express.static(clientDist));
    // A stale hashed asset must not get index.html, which a cache-first rule would keep as the asset.
    app.use('/assets', (_, res) => {
      res.sendStatus(404);
    });
    app.get('/{*splat}', (_, res) => {
      res.sendFile('index.html', { root: clientDist });
    });
  }

  app.use(errorHandler);

  return app;
};
