import axios from 'axios';
import dotenv from 'dotenv';
import { LRUCache } from 'lru-cache';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { connectDB } from './config/dbConfig.js';
import { loadConfig } from './config/loadConfig.js';
import { ForecastController } from './controllers/forecastController.js';
import { GeocodeController } from './controllers/geocodeController.js';
import { ParksController } from './controllers/parksController.js';
import { PlanController } from './controllers/planController.js';
import { TripsController } from './controllers/tripsController.js';
import { VehiclesController } from './controllers/vehiclesController.js';
import { Park } from './models/parkSchema.js';
import { Trip } from './models/tripSchema.js';
import { createForecastRouter } from './routes/forecastRouter.js';
import { createParksRouter } from './routes/parksRouter.js';
import { createPlanRouter } from './routes/planRouter.js';
import { createTripsRouter } from './routes/tripsRouter.js';
import { createVehiclesRouter } from './routes/vehiclesRouter.js';
import { ForecastService } from './services/forecastService.js';
import {
  GEOAPIFY_MIN_INTERVAL_MS,
  GeocodingService,
  SEARCH_CACHE_OPTIONS,
} from './services/geocodingService.js';
import { ParksService } from './services/parksService.js';
import {
  OSRM_MIN_INTERVAL_MS,
  RoutingService,
} from './services/routingService.js';
import { TripsService } from './services/tripsService.js';
import { VehicleService } from './services/vehicleService.js';
import type { Place } from './types.js';
import { errorMessage } from './utils/errorResponses.js';
import { createThrottle } from './utils/throttle.js';

dotenv.config();

const buildRouters = (config: ReturnType<typeof loadConfig>) => {
  const parksService = new ParksService(
    axios,
    config.npsApiKey,
    Park,
    Date.now,
  );
  const forecastService = new ForecastService(axios, Park);
  const tripsService = new TripsService(Trip);
  const routingService = new RoutingService(
    axios,
    config.osrmUrl,
    createThrottle(OSRM_MIN_INTERVAL_MS),
  );
  const geocodingService = new GeocodingService(
    axios,
    config.geoapifyApiKey,
    createThrottle(GEOAPIFY_MIN_INTERVAL_MS),
    new LRUCache<string, Place[]>(SEARCH_CACHE_OPTIONS),
  );

  return {
    parks: createParksRouter(new ParksController(parksService)),
    forecast: createForecastRouter(new ForecastController(forecastService)),
    trips: createTripsRouter(
      new TripsController(tripsService, parksService, forecastService),
    ),
    vehicles: createVehiclesRouter(
      new VehiclesController(new VehicleService(axios)),
    ),
    plan: createPlanRouter(
      new PlanController({ routingService, parksService }),
      new GeocodeController(geocodingService),
    ),
  };
};

/**
 * Starts server after connecting to database
 * @returns {http.Server} HTTP server instance
 */
const startServer = async () => {
  try {
    const config = loadConfig(process.env);
    await connectDB(config.mongodbUri);

    const clientDist = config.isProduction
      ? fileURLToPath(new URL('../../client/dist', import.meta.url))
      : undefined;

    const server = createApp({
      routers: buildRouters(config),
      clientDist,
    }).listen(config.port, () => {
      console.log(`Server running on http://localhost:${config.port}`);
    });

    server.on('error', (err) => {
      console.error('Server error:', err.message);
      process.exit(1);
    });

    return server;
  } catch (err) {
    console.error('Failed to start:', errorMessage(err));
    process.exit(1);
  }
};

startServer();
