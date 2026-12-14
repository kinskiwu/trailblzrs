import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { Campground } from '../../src/models/campgroundModel.js';
import { ParkFacilities } from '../../src/models/parkFacilitiesModel.js';
import { Park } from '../../src/models/parkModel.js';
import { ParksCatalog } from '../../src/services/parksCatalog.js';
import { ParksService } from '../../src/services/parksService.js';
import npsParks from '../fixtures/npsParks.json' with { type: 'json' };
import { stubAxios } from './stubs.js';

const NPS_PARKS_URL = 'https://developer.nps.gov/api/v1/parks';

export const silentLogger = { info: () => {}, warn: () => {} };

/** Empty Park, ParkFacilities and Campground collections on an in-memory MongoDB, with a service reading Park. */
export const startParkDatabase = async () => {
  const mongod = await MongoMemoryServer.create();
  const connection = await mongoose
    .createConnection(mongod.getUri())
    .asPromise();
  const parkModel = connection.model('Park', Park.schema);
  const facilitiesModel = connection.model(
    'ParkFacilities',
    ParkFacilities.schema,
  );
  const campgroundModel = connection.model('Campground', Campground.schema);
  const npsForAlerts = stubAxios();
  const service = new ParksService(
    npsForAlerts.client,
    'test-key',
    parkModel,
    () => 0,
  );

  return {
    parkModel,
    facilitiesModel,
    campgroundModel,
    service,
    npsForAlerts,
    /** Loads the NPS fixture through the catalog, as the server does at start. */
    syncFixture: async () => {
      const catalog = new ParksCatalog(
        stubAxios({ [NPS_PARKS_URL]: npsParks }).client,
        'test-key',
        parkModel,
        () => 0,
        silentLogger,
      );
      await catalog.sync();
    },
    stop: async () => {
      await connection.close();
      await mongod.stop();
    },
  };
};
