import mongoose from 'mongoose';
const { Schema } = mongoose;

const parkSchema = new Schema(
  {
    parkId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    parkCode: { type: String },
    image: { type: String },
    imageCredit: { type: String },
    imageAlt: { type: String },
    name: {
      type: String,
      trim: true,
    },
    city: {
      type: String,
      trim: true,
    },
    state: {
      type: String,
      trim: true,
      uppercase: true,
    },
    states: {
      type: [String],
      default: [],
    },
    description: {
      type: String,
      trim: true,
    },
    activities: {
      type: [String],
      default: [],
    },
    historicalRelevance: {
      type: [String],
      default: [],
    },
    npsLink: { type: String },
    directions: { type: String, trim: true },
    geolocation: {
      latitude: {
        type: Number,
      },
      longitude: {
        type: Number,
      },
    },
  },
  {
    timestamps: true,
  },
);

export const Park = mongoose.model('Park', parkSchema);
