import mongoose from 'mongoose';
import { PRICING_MODES, SEAT_STATUSES } from '../services/fleet.constants.js';

const seatStateSchema = new mongoose.Schema(
  {
    seatNumber: { type: String, required: true },
    row: { type: Number, default: 1 },
    column: { type: Number, default: 1 },
    deck: { type: String, enum: ['main', 'lower', 'upper'], default: 'main' },
    position: { type: String, enum: ['window', 'aisle', 'middle'], default: 'window' },
    berth: { type: String, enum: ['seater', 'sleeper'], default: 'seater' },
    price: { type: Number, min: 0, default: 0 },
    status: { type: String, enum: SEAT_STATUSES, default: 'available' },
    holdToken: { type: String, default: null, select: false },
    holdExpiresAt: { type: Date, default: null, select: false },
    holdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, select: false },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null, select: false },
    transportBooking: { type: mongoose.Schema.Types.ObjectId, ref: 'TransportBooking', default: null, select: false },
  },
  { _id: false }
);

const seatInventorySchema = new mongoose.Schema(
  {
    schedule: { type: mongoose.Schema.Types.ObjectId, ref: 'TravelSchedule', required: true, index: true },
    journeyDate: { type: Date, required: true, index: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true, index: true },
    route: { type: mongoose.Schema.Types.ObjectId, ref: 'Route', required: true },
    bookingMode: { type: String, enum: PRICING_MODES, default: 'per_seat' },
    seats: { type: [seatStateSchema], default: [] },
  },
  { timestamps: true }
);

seatInventorySchema.index({ schedule: 1, journeyDate: 1 }, { unique: true });
seatInventorySchema.index({ vehicle: 1, journeyDate: 1 });

export default mongoose.model('SeatInventory', seatInventorySchema);
