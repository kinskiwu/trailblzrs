import mongoose from 'mongoose';
import { TRIP_RETENTION_MS } from '../services/tripLifecycle.js';
import type { Forecast, ParkDetails, TripDay } from '../types.js';

const { Schema } = mongoose;

const routeSchema = new Schema(
  {
    startPlaceId: String,
    endPlaceId: String,
    roundTrip: Boolean,
    maxDriveHours: Number,
    days: [new Schema({ date: String, parkIds: [String] }, { _id: false })],
  },
  { _id: false },
);

const vehicleSchema = new Schema(
  {
    vehicleId: Number,
    label: String,
    mpg: Number,
    fuelType: String,
    passengers: Number,
    pricePerGallon: Number,
    feesAndTolls: Number,
  },
  { _id: false },
);

const tripSchema = new Schema(
  {
    tripId: {
      type: String,
      unique: true,
    },
    ownerId: { type: String, index: true },
    ownerName: String,
    name: { type: String, trim: true, maxlength: 60 },
    coverImage: String,
    tripDetails: [
      {
        date: {
          type: String,
        },
        parkDetails: [
          {
            parkId: { type: String },
            parkName: { type: String },
            state: { type: String },
            npsLink: { type: String },
            directions: { type: String },
          },
        ],
        forecastDetails: [
          {
            parkId: { type: String },
            high: { type: Number },
            low: { type: Number },
            weather: { type: String },
            windSpeed: { type: String },
            humidity: { type: Number },
            precipitationChance: { type: Number },
            icon: { type: String },
          },
        ],
      },
    ],
    route: routeSchema,
    vehicle: vehicleSchema,
    revision: { type: Number, default: 0 },
    deletedAt: {
      type: Date,
      index: { expireAfterSeconds: TRIP_RETENTION_MS / 1000 },
    },
  },
  {
    timestamps: true,
  },
);
type Nullable<T> = { [K in keyof T]?: T[K] | null };

export type TripDetails = (Omit<TripDay, 'parkDetails' | 'forecastDetails'> & {
  parkDetails: Nullable<ParkDetails>[];
  forecastDetails: Nullable<Forecast & { parkId: string }>[];
})[];

export const Trip = mongoose.model('Trip', tripSchema);
