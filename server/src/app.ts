import express from 'express';
import type { Express } from 'express';
import cors from 'cors';
import parksRouter from './routes/parksRouter.js';
import forecastRouter from './routes/forecastRouter.js';
import tripsRouter from './routes/tripsRouter.js';
import vehiclesRouter from './routes/vehiclesRouter.js';
import planRouter from './routes/planRouter.js';
import { notFoundError } from './utils/errorResponses.js';

export interface AppOptions {
  clientDist?: string;
}

export const createApp = ({ clientDist }: AppOptions = {}): Express => {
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
  app.use('/api/parks', parksRouter);
  app.use('/api/forecast', forecastRouter);
  app.use('/api/trips', tripsRouter);
  app.use('/api', vehiclesRouter);
  app.use('/api', planRouter);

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
    app.get('*', (_, res) => {
      res.sendFile('index.html', { root: clientDist });
    });
  }

  return app;
};
