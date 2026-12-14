import axios from 'axios';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { createAuth } from './auth.js';
import { createRateLimits } from './middleware/rateLimits.js';
import { buildRouters } from './buildRouters.js';
import { connectDB } from './connectDb.js';
import { loadConfig } from './config/loadConfig.js';
import { Campground } from './models/campgroundModel.js';
import { Favorite } from './models/favoriteModel.js';
import { Park } from './models/parkModel.js';
import { ParkFacilities } from './models/parkFacilitiesModel.js';
import { Trip } from './models/tripModel.js';
import { CatalogEnrichment } from './services/catalogEnrichment.js';
import { syncCatalog } from './services/catalogSync.js';
import { ParksCatalog } from './services/parksCatalog.js';
import { errorMessage } from './errors.js';

dotenv.config();

const logSyncFailure = (err: unknown) =>
  console.error('Park catalog sync failed:', errorMessage(err));

const startServer = async () => {
  try {
    const config = loadConfig(process.env);
    await connectDB(config.mongodbUri);

    const catalog = new ParksCatalog(
      axios,
      config.npsApiKey,
      Park,
      Date.now,
      console,
    );
    const enrichment = new CatalogEnrichment(
      axios,
      config.npsApiKey,
      Park,
      Campground,
      Date.now,
      console,
    );
    const syncWhenStale = async () => {
      if (await catalog.isStale()) {
        await syncCatalog({ catalog, enrichment, logger: console });
      }
    };
    syncWhenStale().catch(logSyncFailure);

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
      routers: buildRouters({
        config,
        http: axios,
        models: {
          park: Park,
          parkFacilities: ParkFacilities,
          trip: Trip,
          favorite: Favorite,
        },
        now: Date.now,
        clock: performance,
        logger: console,
        limits: createRateLimits(),
      }),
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
