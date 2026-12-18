import type axios from 'axios';
import { LRUCache, type Perf } from 'lru-cache';
import type { AppRouters } from './app.js';
import type { createRateLimits } from './middleware/rateLimits.js';
import type { Config } from './config/loadConfig.js';
import { FavoritesController } from './controllers/favoritesController.js';
import { ForecastController } from './controllers/forecastController.js';
import { GeocodeController } from './controllers/geocodeController.js';
import { ParkFacilitiesController } from './controllers/parkFacilitiesController.js';
import { ParksController } from './controllers/parksController.js';
import { RecentStartsController } from './controllers/recentStartsController.js';
import { PlanController } from './controllers/planController.js';
import { TripRouteController } from './controllers/tripRouteController.js';
import { TripsController } from './controllers/tripsController.js';
import { VehiclesController } from './controllers/vehiclesController.js';
import type { Campground } from './models/campgroundModel.js';
import type { Favorite } from './models/favoriteModel.js';
import type { ParkFacilities } from './models/parkFacilitiesModel.js';
import type { Park } from './models/parkModel.js';
import type { Trip } from './models/tripModel.js';
import type { Place } from './types.js';
import { createFavoritesRouter } from './routes/favoritesRouter.js';
import { createForecastRouter } from './routes/forecastRouter.js';
import { createParkFacilitiesRouter } from './routes/parkFacilitiesRouter.js';
import { createParksRouter } from './routes/parksRouter.js';
import { createPlanRouter } from './routes/planRouter.js';
import { createRecentStartsRouter } from './routes/recentStartsRouter.js';
import { createTripsRouter } from './routes/tripsRouter.js';
import { createVehiclesRouter } from './routes/vehiclesRouter.js';
import { FavoritesService } from './services/favoritesService.js';
import { ForecastService, type NwsPoints } from './services/forecastService.js';
import { GeocodingService } from './services/geocodingService.js';
import { ParkFacilitiesService } from './services/parkFacilitiesService.js';
import { ParksService } from './services/parksService.js';
import { RecentStartsService } from './services/recentStartsService.js';
import { RoutingService } from './services/routingService.js';
import { TripRouteService } from './services/tripRouteService.js';
import { TripsService } from './services/tripsService.js';
import { VehicleService } from './services/vehicleService.js';

const NWS_POINTS_TTL_MS = 86_400_000;
const NWS_POINTS_CACHE_MAX = 500;
const FORECAST_CONCURRENCY = 4;
const RESOLVED_PLACES_CACHE_MAX = 500;

export interface RouterDeps {
  config: Pick<Config, 'npsApiKey' | 'googleMapsServerKey'>;
  http: Pick<typeof axios, 'get' | 'post'>;
  models: {
    park: Pick<
      typeof Park,
      | 'find'
      | 'findOne'
      | 'countDocuments'
      | 'estimatedDocumentCount'
      | 'aggregate'
    >;
    parkFacilities: Pick<typeof ParkFacilities, 'findOne' | 'updateOne'>;
    campground: Pick<typeof Campground, 'find'>;
    trip: Pick<typeof Trip, 'findOneAndUpdate' | 'find' | 'findOne'>;
    favorite: Pick<typeof Favorite, 'find' | 'updateOne' | 'deleteOne'>;
  };
  now: () => number;
  clock: Perf;
  logger: Pick<Console, 'warn'>;
  limits: Pick<ReturnType<typeof createRateLimits>, 'tripWrites' | 'tripRoute'>;
}

export const buildRouters = ({
  config,
  http,
  models,
  now,
  clock,
  logger,
  limits,
}: RouterDeps): AppRouters => {
  const parksService = new ParksService(
    http,
    config.npsApiKey,
    models.park,
    now,
  );
  const forecastService = new ForecastService(
    http,
    models.park,
    new LRUCache<string, NwsPoints>({
      max: NWS_POINTS_CACHE_MAX,
      ttl: NWS_POINTS_TTL_MS,
    }),
  );
  const tripsService = new TripsService(models.trip, now);
  const routingService = new RoutingService(http, config.googleMapsServerKey);
  const geocodingService = new GeocodingService(
    http,
    config.googleMapsServerKey,
  );

  return {
    parks: createParksRouter(new ParksController(parksService)),
    parkFacilities: createParkFacilitiesRouter(
      new ParkFacilitiesController(
        new ParkFacilitiesService(
          http,
          config.npsApiKey,
          models.parkFacilities,
          models.park,
          models.campground,
          now,
        ),
      ),
    ),
    forecast: createForecastRouter(new ForecastController(forecastService)),
    trips: createTripsRouter(
      new TripsController(
        tripsService,
        parksService,
        forecastService,
        FORECAST_CONCURRENCY,
        logger,
      ),
      new TripRouteController(
        new TripRouteService(
          tripsService,
          parksService,
          routingService,
          geocodingService,
        ),
      ),
      limits,
    ),
    favorites: createFavoritesRouter(
      new FavoritesController(
        new FavoritesService(models.favorite),
        parksService,
      ),
    ),
    vehicles: createVehiclesRouter(
      new VehiclesController(new VehicleService(http, clock)),
    ),
    plan: createPlanRouter(
      new PlanController({ routingService, parksService, geocodingService }),
      new GeocodeController(geocodingService),
    ),
    recentStarts: createRecentStartsRouter(
      new RecentStartsController(
        new RecentStartsService(
          tripsService,
          geocodingService,
          new LRUCache<string, Place>({ max: RESOLVED_PLACES_CACHE_MAX }),
        ),
      ),
    ),
  };
};
