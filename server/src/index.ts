import axios from 'axios';
import dotenv from 'dotenv';
import { LRUCache } from 'lru-cache';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { createAuth } from './auth.js';
import { connectDB } from './config/dbConfig.js';
import { loadConfig } from './config/loadConfig.js';
import { FavoritesController } from './controllers/favoritesController.js';
import { ForecastController } from './controllers/forecastController.js';
import { GeocodeController } from './controllers/geocodeController.js';
import { ParksController } from './controllers/parksController.js';
import { PlanController } from './controllers/planController.js';
import { TripRouteController } from './controllers/tripRouteController.js';
import { TripsController } from './controllers/tripsController.js';
import { VehiclesController } from './controllers/vehiclesController.js';
import { Favorite } from './models/favoriteSchema.js';
import { Park } from './models/parkSchema.js';
import { Trip } from './models/tripSchema.js';
import { createFavoritesRouter } from './routes/favoritesRouter.js';
import { createForecastRouter } from './routes/forecastRouter.js';
import { createParksRouter } from './routes/parksRouter.js';
import { createPlanRouter } from './routes/planRouter.js';
import { createTripRouteRouter } from './routes/tripRouteRouter.js';
import { createTripsRouter } from './routes/tripsRouter.js';
import { createVehiclesRouter } from './routes/vehiclesRouter.js';
import { FavoritesService } from './services/favoritesService.js';
import { ForecastService, type NwsPoints } from './services/forecastService.js';
import { GeocodingService } from './services/geocodingService.js';
import { ParksCatalog } from './services/parksCatalog.js';
import { ParksService } from './services/parksService.js';
import { RoutingService } from './services/routingService.js';
import { TripRouteService } from './services/tripRouteService.js';
import { TripsService } from './services/tripsService.js';
import { VehicleService } from './services/vehicleService.js';
import { errorMessage } from './utils/errorResponses.js';

const ONE_DAY_MS = 86_400_000;
const FORECAST_CONCURRENCY = 4;
const NWS_POINTS_CACHE_MAX = 500;

dotenv.config();

const logSyncFailure = (err: unknown) =>
  console.error('Park catalog sync failed:', errorMessage(err));

const buildRouters = (config: ReturnType<typeof loadConfig>) => {
  const parksService = new ParksService(
    axios,
    config.npsApiKey,
    Park,
    Date.now,
  );
  const forecastService = new ForecastService(
    axios,
    Park,
    new LRUCache<string, NwsPoints>({
      max: NWS_POINTS_CACHE_MAX,
      ttl: ONE_DAY_MS,
    }),
  );
  const tripsService = new TripsService(Trip);
  const routingService = new RoutingService(axios, config.googleMapsServerKey);
  const geocodingService = new GeocodingService(
    axios,
    config.googleMapsServerKey,
  );

  return {
    parks: createParksRouter(new ParksController(parksService)),
    forecast: createForecastRouter(new ForecastController(forecastService)),
    trips: createTripsRouter(
      new TripsController(
        tripsService,
        parksService,
        forecastService,
        FORECAST_CONCURRENCY,
      ),
    ),
    favorites: createFavoritesRouter(
      new FavoritesController(new FavoritesService(Favorite), parksService),
    ),
    vehicles: createVehiclesRouter(
      new VehiclesController(new VehicleService(axios)),
    ),
    tripRoute: createTripRouteRouter(
      new TripRouteController(
        new TripRouteService(
          tripsService,
          parksService,
          routingService,
          geocodingService,
        ),
      ),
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

    const catalog = new ParksCatalog(axios, config.npsApiKey, Park, Date.now);
    catalog.syncIfStale().catch(logSyncFailure);
    setInterval(() => catalog.sync().catch(logSyncFailure), ONE_DAY_MS).unref();

    const clientDist = config.isProduction
      ? fileURLToPath(new URL('../../client/dist', import.meta.url))
      : undefined;

    const auth = createAuth({
      db: mongoose.connection.getClient().db(),
      secret: config.betterAuthSecret,
      baseUrl: config.betterAuthUrl,
      trustedOrigins:
        config.isProduction || !config.clientOrigin
          ? []
          : [config.clientOrigin],
    });

    const server = createApp({
      auth,
      routers: buildRouters(config),
      clientDist,
      corsOrigin: config.isProduction ? undefined : config.clientOrigin,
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
