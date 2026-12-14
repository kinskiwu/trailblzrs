import axios from 'axios';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { loadConfig } from '../src/config/loadConfig.js';
import { errorMessage } from '../src/errors.js';
import { Campground } from '../src/models/campgroundModel.js';
import { Park } from '../src/models/parkModel.js';
import { CatalogEnrichment } from '../src/services/catalogEnrichment.js';
import { syncCatalog } from '../src/services/catalogSync.js';
import { ParksCatalog } from '../src/services/parksCatalog.js';

dotenv.config();

try {
  const config = loadConfig(process.env);
  await mongoose.connect(config.mongodbUri);
  await syncCatalog({
    catalog: new ParksCatalog(axios, config.npsApiKey, Park, Date.now, console),
    enrichment: new CatalogEnrichment(
      axios,
      config.npsApiKey,
      Park,
      Campground,
      Date.now,
      console,
    ),
    logger: console,
  });
} catch (error) {
  console.error('Catalog sync failed:', errorMessage(error));
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
