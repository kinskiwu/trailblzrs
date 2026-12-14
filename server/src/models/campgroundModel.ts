import mongoose from 'mongoose';
const { Schema } = mongoose;

const campgroundSchema = new Schema({
  npsId: { type: String, required: true, unique: true },
  parkId: { type: String, required: true, index: true },
  parkCode: { type: String },
  name: { type: String },
  lat: { type: Number },
  lon: { type: Number },
  sites: {
    total: { type: Number },
    tentOnly: { type: Number },
    rvOnly: { type: Number },
    electricalHookups: { type: Number },
    group: { type: Number },
    horse: { type: Number },
    walkBoatTo: { type: Number },
    other: { type: Number },
  },
  amenities: {
    toilets: { type: [String], default: [] },
    showers: { type: [String], default: [] },
    potableWater: { type: [String], default: [] },
    cellPhoneReception: { type: String },
  },
  reservationUrl: { type: String },
  syncedAt: { type: Date, required: true },
});

export const Campground = mongoose.model('Campground', campgroundSchema);
