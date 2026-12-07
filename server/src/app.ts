import express from 'express';
import type { Express, Router } from 'express';
import cors from 'cors';
import { errorHandler } from './middleware/errorHandler.js';
import { notFoundError } from './utils/errorResponses.js';

export interface AppRouters {
  parks: Router;
  forecast: Router;
  trips: Router;
  vehicles: Router;
  plan: Router;
}

export interface AppDeps {
  routers: AppRouters;
  clientDist?: string;
}

export const createApp = ({ routers, clientDist }: AppDeps): Express => {
  const app = express();

  // Middleware
  app.use(cors());
  // Saved trips carry the full route geometry, which exceeds the 100kb default.
  app.use(express.json({ limit: '5mb' }));

  // Health check route
  app.get('/api/test', (_, res) => {
    res.json({ message: 'Welcome to Trailblzrs API!' });
  });

  // API routes
  app.use('/api/parks', routers.parks);
  app.use('/api/forecast', routers.forecast);
  app.use('/api/trips', routers.trips);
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
