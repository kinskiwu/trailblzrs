import mongoose from 'mongoose';
import type { Forecast, ParkDetails, TripDay } from '../types.js';

const { Schema } = mongoose;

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
