import { QueryClient } from '@tanstack/react-query';
import type { Apis } from '../../src/api/ApiProvider';

export type ApiOverrides = { [Name in keyof Apis]?: Partial<Apis[Name]> };

const SIGNED_IN_USER = { userId: 'u1', name: 'Ana Wu' };

const defaultApis = (): Apis => ({
  auth: {
    getSession: jest.fn().mockResolvedValue(SIGNED_IN_USER),
    signIn: jest.fn(),
    signOut: jest.fn(),
  },
  favorites: {
    list: jest.fn().mockResolvedValue([]),
    add: jest.fn(),
    remove: jest.fn(),
  },
  forecast: { getForecast: jest.fn() },
  parks: {
    getParks: jest.fn(),
    getParksByIds: jest.fn().mockResolvedValue([]),
    getPins: jest.fn(),
    getAlerts: jest.fn().mockResolvedValue([]),
  },
  plan: {
    plan: jest.fn(),
    searchPlaces: jest.fn(),
    resolvePlace: jest.fn(),
    reversePlace: jest.fn(),
  },
  trips: {
    getTrip: jest.fn(),
    getTripRoute: jest.fn(),
    listTrips: jest.fn().mockResolvedValue([]),
    createTrip: jest.fn(),
    updateTrip: jest.fn(),
  },
  vehicles: {
    getYears: jest.fn(),
    getMakes: jest.fn(),
    getModels: jest.fn(),
    getOptions: jest.fn(),
    getVehicle: jest.fn(),
    getFuelPrices: jest.fn(),
  },
});

export const stubApis = (overrides: ApiOverrides = {}): Apis => {
  const defaults = defaultApis();
  return {
    auth: { ...defaults.auth, ...overrides.auth },
    favorites: { ...defaults.favorites, ...overrides.favorites },
    forecast: { ...defaults.forecast, ...overrides.forecast },
    parks: { ...defaults.parks, ...overrides.parks },
    plan: { ...defaults.plan, ...overrides.plan },
    trips: { ...defaults.trips, ...overrides.trips },
    vehicles: { ...defaults.vehicles, ...overrides.vehicles },
  };
};

export const newQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });
