import mongoose from 'mongoose';
import type { Forecast, ParkDetails, TripDay } from '../types.js';

const { Schema } = mongoose;

const placeSchema = new Schema(
  { label: String, lat: Number, lon: Number },
  { _id: false },
);

const routeSchema = new Schema(
  {
    start: placeSchema,
    end: placeSchema,
    roundTrip: Boolean,
    maxDriveHours: Number,
    days: [
      new Schema(
        {
          date: String,
          parkIds: [String],
          driveMinutes: Number,
          distanceMiles: Number,
          longDrive: Boolean,
        },
        { _id: false },
      ),
    ],
    geometry: [[Number]],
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
  },
  { _id: false },
);

const tripSchema = new Schema(
  {
    tripId: {
      type: String,
      unique: true,
    },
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
