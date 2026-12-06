import express from 'express';
import type { Express } from 'express';
import cors from 'cors';
import parksRouter from './routes/parksRouter.js';
import forecastRouter from './routes/forecastRouter.js';
import tripsRouter from './routes/tripsRouter.js';
import { notFoundError } from './utils/errorResponses.js';

export const createApp = (): Express => {
  const app = express();

  // Middleware
  app.use(cors());
  app.use(express.json());

  // Health check route
  app.get('/api/test', (_, res) => {
    res.json({ message: 'Welcome to Trailblzrs API!' });
  });

  // API routes
  app.use('/api/parks', parksRouter);
  app.use('/api/forecast', forecastRouter);
  app.use('/api/trips', tripsRouter);

  // 404 handler route
  app.use('/api/*', (req, res) => {
    const error = notFoundError('Endpoint');
    error.details = `${req.method} ${req.originalUrl} is not a valid endpoint`;

    res.status(error.status).json({
      success: false,
      message: error.message,
      details: error.details,
    });
  });

  return app;
};
