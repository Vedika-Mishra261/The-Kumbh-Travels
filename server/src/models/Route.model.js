import mongoose from 'mongoose';
import { VEHICLE_SERVICE_CATEGORIES, LOCATION_TYPES } from '../services/fleet.constants.js';

const routeStopSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    city: { type: String, trim: true, maxlength: 80, default: '' },
    arrivalOffsetMinutes: { type: Number, min: 0, max: 10000, default: 0 },
    departureOffsetMinutes: { type: Number, min: 0, max: 10000, default: 0 },
  },
  { _id: false }
);

const routeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 180 },
    code: { type: String, required: true, uppercase: true, trim: true },
    origin: { type: String, required: true, trim: true, maxlength: 120 },
    destination: { type: String, required: true, trim: true, maxlength: 120 },
    originType: { type: String, enum: LOCATION_TYPES, default: 'city' },
    destinationType: { type: String, enum: LOCATION_TYPES, default: 'city' },
    serviceType: { type: String, enum: VEHICLE_SERVICE_CATEGORIES, default: 'intercity', index: true },
    stops: { type: [routeStopSchema], default: [] },
    distanceKm: { type: Number, min: 0, max: 20000, default: 0 },
    estimatedDurationMinutes: { type: Number, min: 15, max: 10000, default: 120 },
    basePricePerSeat: { type: Number, min: 0, max: 1000000, default: 0 },
    baseFullVehiclePrice: { type: Number, min: 0, max: 10000000, default: 0 },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    isActive: { type: Boolean, default: true, index: true },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

routeSchema.index({ code: 1 }, { unique: true });
routeSchema.index({ origin: 1, destination: 1, isActive: 1 });

export default mongoose.model('Route', routeSchema);
