import type { Apis } from '../../src/api/ApiProvider';

export const unusedApis: Pick<Apis, 'plan' | 'vehicles'> = {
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
