import express from 'express';
import type { Express, Router } from 'express';
import cors from 'cors';
import { toNodeHandler } from 'better-auth/node';
import type { AuthPort } from './auth.js';
import { createRateLimits } from './middleware/rateLimits.js';
import { requireSession } from './middleware/requireSession.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFoundError } from './utils/errorResponses.js';

export interface AppRouters {
  parks: Router;
  forecast: Router;
  trips: Router;
  favorites: Router;
  vehicles: Router;
  plan: Router;
  tripRoute: Router;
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

  // Middleware
  if (corsOrigin) app.use(cors({ origin: [corsOrigin] }));
  // Better Auth reads the raw body, so it mounts before express.json()
  app.all('/api/auth/*splat', toNodeHandler(auth));
  app.use(express.json());

  app.get('/api/health', (_, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api', requireSession(auth));

  const limits = createRateLimits();
  app.use('/api/geocode', limits.geocode);
  app.use('/api/plan', limits.plan);
  app.get('/api/trips/:tripId/route', limits.tripRoute);
  app.post('/api/trips', limits.tripWrites);
  app.put('/api/trips/:tripId', limits.tripWrites);
  app.put('/api/me/favorites/:parkId', limits.favoriteWrites);
  app.delete('/api/me/favorites/:parkId', limits.favoriteWrites);

  // API routes
  app.use('/api/parks', routers.parks);
  app.use('/api/forecast', routers.forecast);
  app.use('/api/trips', routers.trips);
  app.use('/api/me/favorites', routers.favorites);
  app.use('/api/trips', routers.tripRoute);
  app.use('/api', routers.vehicles);
  app.use('/api', routers.plan);

  // 404 handler route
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
    app.use(express.static(clientDist));
    app.get('/{*splat}', (_, res) => {
      res.sendFile('index.html', { root: clientDist });
    });
  }

  app.use(errorHandler);

  return app;
};
