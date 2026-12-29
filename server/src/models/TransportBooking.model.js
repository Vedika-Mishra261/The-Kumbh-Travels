import mongoose from 'mongoose';
import {
  PRICING_MODES,
  TRANSPORT_BOOKING_STATUSES,
  PICKUP_TYPES,
  GROUP_TYPES,
  VEHICLE_TYPES,
} from '../services/fleet.constants.js';

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: TRANSPORT_BOOKING_STATUSES, required: true },
    note: { type: String, default: '' },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const seatLineSchema = new mongoose.Schema(
  {
    seatNumber: String,
    label: String,
    price: Number,
  },
  { _id: false }
);

const passengerDetailSchema = new mongoose.Schema(
  {
    fullName: { type: String, trim: true },
    age: { type: Number, min: 0, max: 120 },
    gender: { type: String, trim: true, default: '' },
    seatNumber: { type: String, default: '' },
  },
  { _id: false }
);

const pointSnapshotSchema = new mongoose.Schema(
  {
    name: String,
    time: String,
  },
  { _id: false }
);

const addonSchema = new mongoose.Schema(
  {
    code: String,
    label: String,
    quantity: Number,
    unitPrice: Number,
    totalAmount: Number,
  },
  { _id: false }
);

const vehicleSnapshotSchema = new mongoose.Schema(
  {
    name: String,
    registrationNumber: String,
    type: { type: String, enum: VEHICLE_TYPES },
    seatingCapacity: Number,
    pricingMode: String,
  },
  { _id: false }
);

const routeSnapshotSchema = new mongoose.Schema(
  {
    name: String,
    origin: String,
    destination: String,
    serviceType: String,
    distanceKm: Number,
  },
  { _id: false }
);

const cancellationSchema = new mongoose.Schema(
  {
    reason: { type: String, default: '' },
    cancelledBy: { type: String, default: '' },
    cancelledAt: { type: Date, default: null },
    refundAmount: { type: Number, default: 0 },
  },
  { _id: false }
);

const transportBookingSchema = new mongoose.Schema(
  {
    bookingNumber: { type: String, required: true, unique: true, index: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    schedule: { type: mongoose.Schema.Types.ObjectId, ref: 'TravelSchedule', index: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', index: true },
    route: { type: mongoose.Schema.Types.ObjectId, ref: 'Route' },
    operator: { type: mongoose.Schema.Types.ObjectId, ref: 'TransportOperator' },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver' },
    seatInventory: { type: mongoose.Schema.Types.ObjectId, ref: 'SeatInventory' },
    vehicleSnapshot: {
      type: vehicleSnapshotSchema,
      default: undefined,
    },
    routeSnapshot: {
      type: routeSnapshotSchema,
      default: undefined,
    },
    operatorName: { type: String, default: '' },
    driverName: { type: String, default: '' },
    journeyDate: { type: Date, required: true, index: true },
    departureTime: { type: String, default: '' },
    arrivalTime: { type: String, default: '' },
    arrivalDayOffset: { type: Number, default: 0 },
    mode: { type: String, enum: PRICING_MODES, required: true },
    seats: { type: [seatLineSchema], default: [] },
    passengers: { type: [passengerDetailSchema], default: [] },
    passengerCount: { type: Number, min: 1, default: 1 },
    pickupPoint: { type: pointSnapshotSchema, default: undefined },
    dropoffPoint: { type: pointSnapshotSchema, default: undefined },
    pickupType: { type: String, enum: PICKUP_TYPES, default: 'standard' },
    addons: { type: [addonSchema], default: [] },
    groupType: { type: String, enum: GROUP_TYPES, default: 'individual' },
    pricing: {
      baseAmount: { type: Number, default: 0 },
      seatsAmount: { type: Number, default: 0 },
      vehicleAmount: { type: Number, default: 0 },
      addonsAmount: { type: Number, default: 0 },
      discountAmount: { type: Number, default: 0 },
      couponCode: { type: String, default: '' },
      totalAmount: { type: Number, required: true, min: 0 },
      currency: { type: String, default: 'INR' },
    },
    status: { type: String, enum: TRANSPORT_BOOKING_STATUSES, default: 'hold', index: true },
    holdExpiresAt: { type: Date, default: null },
    seatHoldToken: { type: String, default: null, select: false },
    inventoryCommitted: { type: Boolean, default: false },
    ticketCode: { type: String, default: null },
    ticketIssuedAt: { type: Date, default: null },
    statusHistory: { type: [statusHistorySchema], default: [] },
    cancellation: { type: cancellationSchema, default: () => ({}) },
  },
  { timestamps: true }
);

transportBookingSchema.index(
  { ticketCode: 1 },
  { unique: true, partialFilterExpression: { ticketCode: { $type: 'string' } } }
);
transportBookingSchema.index({ user: 1, createdAt: -1 });

export default mongoose.model('TransportBooking', transportBookingSchema);
