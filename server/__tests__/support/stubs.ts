import { jest } from '@jest/globals';
import type axios from 'axios';
import { TripRouteController } from '../../src/controllers/tripRouteController.js';
import type { TripsController } from '../../src/controllers/tripsController.js';
import { createRateLimits } from '../../src/middleware/rateLimits.js';
import type { Campground } from '../../src/models/campgroundModel.js';
import type { ParkFacilities } from '../../src/models/parkFacilitiesModel.js';
import type { Park } from '../../src/models/parkModel.js';
import type { ForecastService } from '../../src/services/forecastService.js';
import type { ParksService } from '../../src/services/parksService.js';
import type { Trip } from '../../src/models/tripModel.js';
import { createTripsRouter } from '../../src/routes/tripsRouter.js';
import type { TripRouteService } from '../../src/services/tripRouteService.js';
import type { TripsService } from '../../src/services/tripsService.js';

type ApiClient = Pick<typeof axios, 'get'>;
type ParkModel = Pick<
  typeof Park,
  'find' | 'findOne' | 'countDocuments' | 'estimatedDocumentCount' | 'aggregate'
>;

/** Answers only the URLs in `responses`; any other URL rejects, so a real call fails the test. */
export const stubAxios = (responses: Record<string, unknown> = {}) => {
  const get = jest.fn<(url: string, config?: object) => Promise<unknown>>(
    async (url) => {
      if (!(url in responses)) {
        throw new Error(`stubAxios: unexpected request to ${url}`);
      }
      return { data: responses[url] };
    },
  );
  return { get, client: { get } as unknown as ApiClient };
};

export const failingAxios = (error: Error) => {
  const get = jest.fn(async () => {
    throw error;
  });
  return { get, client: { get } as unknown as ApiClient };
};

export const stubParkModel = (
  stored: unknown[] = [],
  found: unknown = null,
) => {
  const find = jest.fn<() => Promise<unknown>>(async () => stored);
  const aggregate = jest.fn<() => Promise<unknown>>(async () => stored);
  const findOne = jest.fn<() => Promise<unknown>>(async () => found);
  const countDocuments = jest.fn<() => Promise<number>>(
    async () => stored.length,
  );
  const estimatedDocumentCount = jest.fn<() => Promise<number>>(
    async () => stored.length,
  );
  return {
    find,
    aggregate,
    findOne,
    countDocuments,
    estimatedDocumentCount,
    model: {
      find,
      aggregate,
      findOne,
      countDocuments,
      estimatedDocumentCount,
    } as unknown as ParkModel,
  };
};

export const stubParkFacilitiesModel = (stored: unknown = null) => {
  const findOne = jest.fn<() => Promise<unknown>>(async () => stored);
  const updateOne = jest.fn<() => Promise<unknown>>(async () => ({}));
  return {
    findOne,
    updateOne,
    model: { findOne, updateOne } as unknown as Pick<
      typeof ParkFacilities,
      'findOne' | 'updateOne'
    >,
  };
};

export const stubCampgroundModel = (stored: unknown[] = []) => {
  const find = jest.fn<() => Promise<unknown>>(async () => stored);
  return {
    find,
    model: { find } as unknown as Pick<typeof Campground, 'find'>,
  };
};

export const stubTripModel = () => {
  const query = {
    sort: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    lean: jest.fn<() => Promise<unknown>>().mockResolvedValue([]),
  };
  const find = jest.fn(() => query);
  const findOne = jest.fn<() => Promise<unknown>>().mockResolvedValue(null);
  const findOneAndUpdate = jest.fn<() => Promise<unknown>>();
  return {
    query,
    find,
    findOne,
    findOneAndUpdate,
    model: { find, findOne, findOneAndUpdate } as unknown as Pick<
      typeof Trip,
      'findOneAndUpdate' | 'find' | 'findOne'
    >,
  };
};

export const fakeParksService = () => ({
  getParksByIds: jest.fn<ParksService['getParksByIds']>(),
  getParkImages: jest.fn<ParksService['getParkImages']>(),
});

export const fakeForecastService = () => ({
  getForecastByParkId: jest.fn<ForecastService['getForecastByParkId']>(),
});

export const silentLogger = { warn: () => {} };

export const fakeTripsService = () => ({
  createTrip: jest.fn<TripsService['createTrip']>(),
  updateTrip: jest.fn<TripsService['updateTrip']>(),
  renameTrip: jest.fn<TripsService['renameTrip']>(),
  deleteTrip: jest.fn<TripsService['deleteTrip']>(),
  restoreTrip: jest.fn<TripsService['restoreTrip']>(),
  getTripById: jest.fn<TripsService['getTripById']>(),
  listTrips: jest.fn<TripsService['listTrips']>(),
});

export const tripsRouterFor = (
  tripsController: TripsController,
  tripRouteController = new TripRouteController({
    getTripRoute: jest.fn<TripRouteService['getTripRoute']>(),
  }),
) =>
  createTripsRouter(tripsController, tripRouteController, createRateLimits());
