import { QueryClient } from '@tanstack/react-query';
import type { Apis } from '../../src/api/ApiProvider';
import type { SessionUser } from '../../src/api/AuthApi';
import type { FuelPrices, VehicleSpec } from '../../src/types';

export type ApiOverrides = { [Name in keyof Apis]?: Partial<Apis[Name]> };

const SIGNED_IN_USER: SessionUser = {
  userId: 'u1',
  name: 'Ana Wu',
  theme: 'system',
};

const DEFAULT_VEHICLE: VehicleSpec = {
  vehicleId: 1,
  label: '2025 Test Sedan',
  mpg: 30,
  cityMpg: 30,
  highwayMpg: 30,
  fuelType: 'Regular Gasoline',
  vehicleClass: 'Midsize Cars',
  bodyType: 'sedan',
};

const DEFAULT_FUEL_PRICES: FuelPrices = {
  regular: 3.5,
  midgrade: 4,
  premium: 4.5,
  diesel: 4,
};

const defaultApis = (): Apis => ({
  auth: {
    getSession: jest.fn().mockResolvedValue(SIGNED_IN_USER),
    signIn: jest.fn(),
    signOut: jest.fn(),
    updateName: jest.fn().mockResolvedValue(undefined),
    updateTheme: jest.fn().mockResolvedValue(undefined),
    changePassword: jest.fn().mockResolvedValue(undefined),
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
    getFilterOptions: jest.fn(),
    getAlerts: jest.fn().mockResolvedValue([]),
    getFacilities: jest.fn().mockResolvedValue({
      restrooms: [],
      visitorCenters: [],
      campgrounds: [],
      campgroundsSyncedAt: null,
      checkedAt: '',
      stale: false,
      fuelInside: 'unknown',
    }),
  },
  plan: {
    plan: jest.fn(),
    searchPlaces: jest.fn(),
    resolvePlace: jest.fn(),
    reversePlace: jest.fn(),
    recentStarts: jest.fn().mockResolvedValue([]),
  },
  trips: {
    getTrip: jest.fn(),
    getTripRoute: jest.fn(),
    listTrips: jest.fn().mockResolvedValue([]),
    createTrip: jest.fn(),
    updateTrip: jest.fn(),
    deleteTrip: jest.fn(),
    restoreTrip: jest.fn(),
  },
  vehicles: {
    getYears: jest.fn(),
    getMakes: jest.fn(),
    getModels: jest.fn(),
    getOptions: jest.fn(),
    getVehicle: jest.fn().mockResolvedValue(DEFAULT_VEHICLE),
    getFuelPrices: jest.fn().mockResolvedValue(DEFAULT_FUEL_PRICES),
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
