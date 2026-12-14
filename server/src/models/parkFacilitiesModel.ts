import mongoose from 'mongoose';
const { Schema } = mongoose;

const placeFields = {
  id: { type: String, required: true },
  name: { type: String, required: true },
  url: { type: String },
};

const parkFacilitiesSchema = new Schema({
  parkId: { type: String, required: true, unique: true },
  parkCode: { type: String },
  checkedAt: { type: Date, required: true },
  restrooms: { type: [new Schema(placeFields, { _id: false })], default: [] },
  visitorCenters: {
    type: [
      new Schema(
        {
          ...placeFields,
          lat: { type: Number, default: null },
          lon: { type: Number, default: null },
        },
        { _id: false },
      ),
    ],
    default: [],
  },
});

export const ParkFacilities = mongoose.model(
  'ParkFacilities',
  parkFacilitiesSchema,
);
