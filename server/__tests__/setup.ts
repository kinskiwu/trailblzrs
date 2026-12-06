import mongoose from 'mongoose';
import { jest } from '@jest/globals';

// Mock mongoose.connect
jest.spyOn(mongoose, 'connect').mockResolvedValue({
  connection: { on: jest.fn() },
} as never);

// Create mock objects
const mockPark = {
  findOneAndUpdate: jest.fn<() => Promise<unknown>>().mockResolvedValue({}),
  find: jest.fn<() => Promise<unknown>>().mockResolvedValue([]),
  findOne: jest.fn<() => Promise<unknown>>().mockResolvedValue(null),
};

const mockTrip = {
  findOneAndUpdate: jest.fn<() => Promise<unknown>>().mockResolvedValue({}),
  findOne: jest.fn<() => Promise<unknown>>().mockResolvedValue(null),
};

jest.unstable_mockModule('../src/models/parkSchema.js', () => ({
  Park: mockPark,
}));

jest.unstable_mockModule('../src/models/tripSchema.js', () => ({
  Trip: mockTrip,
}));

export const mockAxios = () => ({
  get: jest.fn<() => Promise<unknown>>(),
});

export { mockPark as Park, mockTrip as Trip };
