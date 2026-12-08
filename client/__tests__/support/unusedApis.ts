import type { Apis } from '../../src/api/ApiProvider';

export const unusedApis: Pick<
  Apis,
  'auth' | 'favorites' | 'plan' | 'vehicles' | 'forecast'
> = {
  auth: {
    getSession: jest.fn().mockResolvedValue({ userId: 'u1', name: 'Ana Wu' }),
    signIn: jest.fn(),
    signOut: jest.fn(),
  },
  favorites: {
    list: jest.fn().mockResolvedValue([]),
    add: jest.fn(),
    remove: jest.fn(),
  },
  forecast: { getForecast: jest.fn() },
  plan: {
    plan: jest.fn(),
    searchPlaces: jest.fn(),
    resolvePlace: jest.fn(),
    reversePlace: jest.fn(),
  },
  vehicles: {
    getYears: jest.fn(),
    getMakes: jest.fn(),
    getModels: jest.fn(),
    getOptions: jest.fn(),
    getVehicle: jest.fn(),
    getFuelPrices: jest.fn(),
  },
};
