import mongoose from 'mongoose';
import {
  VEHICLE_TYPES,
  VEHICLE_SERVICE_CATEGORIES,
  PRICING_MODES,
  VEHICLE_AVAILABILITY_STATUSES,
} from '../services/fleet.constants.js';

const seatTemplateItemSchema = new mongoose.Schema(
  {
    seatNumber: { type: String, required: true, trim: true },
    row: { type: Number, required: true, min: 1 },
    column: { type: Number, required: true, min: 1 },
    deck: { type: String, enum: ['main', 'lower', 'upper'], default: 'main' },
    position: { type: String, enum: ['window', 'aisle', 'middle'], default: 'window' },
    berth: { type: String, enum: ['seater', 'sleeper'], default: 'seater' },
    priceDelta: { type: Number, default: 0 },
  },
  { _id: false }
);

const layoutSchema = new mongoose.Schema(
  {
    left: { type: Number, min: 1, max: 3, default: 2 },
    right: { type: Number, min: 1, max: 3, default: 2 },
  },
  { _id: false }
);

const vehicleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    registrationNumber: { type: String, required: true, uppercase: true, trim: true },
    type: { type: String, enum: VEHICLE_TYPES, required: true, index: true },
    operator: { type: mongoose.Schema.Types.ObjectId, ref: 'TransportOperator', required: true, index: true },
    defaultDriver: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver', default: null },
    seatingCapacity: { type: Number, required: true, min: 1, max: 80 },
    layout: {
      type: layoutSchema,
      default: () => ({ left: 2, right: 2 }),
    },
    seatTemplate: { type: [seatTemplateItemSchema], default: [] },
    pricingMode: { type: String, enum: PRICING_MODES, required: true },
    basePricePerSeat: { type: Number, min: 0, default: 0 },
    fullVehiclePrice: { type: Number, min: 0, default: 0 },
    serviceCategories: { type: [String], enum: VEHICLE_SERVICE_CATEGORIES, default: ['intercity'] },
    images: { type: [String], default: [] },
    amenities: { type: [String], default: [] },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    modelYear: { type: Number, min: 1980, max: 2100, default: null },
    availableDates: { type: [Date], default: [] },
    blockedDates: { type: [Date], default: [] },
    availabilityStatus: { type: String, enum: VEHICLE_AVAILABILITY_STATUSES, default: 'available', index: true },
    isActive: { type: Boolean, default: true, index: true },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

vehicleSchema.index({ registrationNumber: 1 }, { unique: true });
vehicleSchema.index({ operator: 1, isActive: 1 });

export default mongoose.model('Vehicle', vehicleSchema);
