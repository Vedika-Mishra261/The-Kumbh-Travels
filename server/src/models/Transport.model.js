import mongoose from 'mongoose';

const transportSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: ['bus', 'private_car', 'tempo_traveller'], required: true, index: true },
    pickupLocation: { type: String, required: true, trim: true, index: true },
    dropLocation: { type: String, required: true, trim: true, index: true },
    availableDates: [{ type: Date, index: true }],
    passengerCapacity: { type: Number, required: true, min: 1 },
    pricingType: { type: String, enum: ['per_vehicle', 'per_seat'], default: 'per_vehicle' },
    price: { type: Number, required: true, min: 0 },
    journeyDurationHours: { type: Number, required: true, min: 0.5 },
    totalUnits: { type: Number, required: true, min: 0 }, // vehicles or seats depending on pricingType
    availableUnits: { type: Number, required: true, min: 0 },
    amenities: [{ type: String, trim: true }],
    description: { type: String, trim: true, default: '' },
    images: [{ type: String, trim: true }],
    isActive: { type: Boolean, default: true, index: true },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

transportSchema.index({ type: 1, isActive: 1 });
transportSchema.index({ pickupLocation: 1, dropLocation: 1 });

export default mongoose.model('Transport', transportSchema);
