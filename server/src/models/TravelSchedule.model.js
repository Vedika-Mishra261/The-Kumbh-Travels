import mongoose from 'mongoose';
import { PRICING_MODES, VEHICLE_TYPES } from '../services/fleet.constants.js';

const pointSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 150 },
    time: { type: String, trim: true, maxlength: 10, default: '' },
  },
  { _id: false }
);

const vehicleSnapshotSchema = new mongoose.Schema(
  {
    name: { type: String, default: '' },
    registrationNumber: { type: String, default: '' },
    type: { type: String, enum: VEHICLE_TYPES },
    seatingCapacity: { type: Number, default: 0 },
  },
  { _id: false }
);

const travelScheduleSchema = new mongoose.Schema(
  {
    route: { type: mongoose.Schema.Types.ObjectId, ref: 'Route', required: true, index: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true, index: true },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver', default: null, index: true },
    operator: { type: mongoose.Schema.Types.ObjectId, ref: 'TransportOperator', required: true, index: true },
    routeName: { type: String, trim: true, default: '' },
    origin: { type: String, trim: true, index: true },
    destination: { type: String, trim: true, index: true },
    serviceType: { type: String, trim: true, index: true },
    distanceKm: { type: Number, default: 0 },
    estimatedDurationMinutes: { type: Number, default: 120 },
    vehicleSnapshot: {
      type: vehicleSnapshotSchema,
      default: () => ({}),
    },
    driverName: { type: String, trim: true, default: '' },
    availableDates: { type: [Date], required: true, index: true },
    departureTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    arrivalTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    arrivalDayOffset: { type: Number, min: 0, max: 2, default: 0 },
    pricingMode: { type: String, enum: PRICING_MODES, required: true },
    pricePerSeat: { type: Number, min: 0, default: 0 },
    fullVehiclePrice: { type: Number, min: 0, default: 0 },
    boardingPoints: { type: [pointSchema], default: [] },
    dropoffPoints: { type: [pointSchema], default: [] },
    isActive: { type: Boolean, default: true, index: true },
    isSample: { type: Boolean, default: false },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
    layoutVersion: { type: Number, default: 1 },
  },
  { timestamps: true }
);

travelScheduleSchema.index({ vehicle: 1, isActive: 1, availableDates: 1 });
travelScheduleSchema.index({ route: 1, isActive: 1, availableDates: 1 });

export default mongoose.model('TravelSchedule', travelScheduleSchema);
