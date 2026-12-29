import mongoose from 'mongoose';

export const BOOKING_STATUSES = ['pending', 'payment_pending', 'confirmed', 'cancelled', 'refund_pending', 'refunded'];

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: BOOKING_STATUSES, required: true },
    note: { type: String, default: '' },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    bookingId: { type: String, required: true, unique: true, index: true },
    bookingType: { type: String, enum: ['package', 'transport', 'hotel', 'combined', 'custom'], default: 'package', index: true },
    transportBookings: [{ type: mongoose.Schema.Types.ObjectId, ref: 'TransportBooking' }],
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    package: { type: mongoose.Schema.Types.ObjectId, ref: 'Package', index: true },
    packageSnapshot: {
      title: String,
      slug: String,
      destinationName: String,
      durationDays: Number,
      durationNights: Number,
      coverImage: String,
      cancellationPolicy: String,
    },
    rooms: [
      {
        room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room' },
        hotel: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel' },
        hotelName: String,
        roomType: String,
        checkIn: Date,
        checkOut: Date,
        nights: Number,
        roomsRequested: Number,
        guests: Number,
        pricePerNight: Number,
        totalAmount: Number,
      },
    ],
    transports: [
      {
        transport: { type: mongoose.Schema.Types.ObjectId, ref: 'Transport' },
        name: String,
        pickupLocation: String,
        dropLocation: String,
        pricingType: String,
        date: Date,
        quantity: Number,
        passengers: Number,
        price: Number,
        totalAmount: Number,
      },
    ],
    travelDate: { type: Date, required: true, index: true },
    passengers: {
      fullName: { type: String, required: true, trim: true },
      email: { type: String, required: true, lowercase: true, trim: true },
      mobile: { type: String, required: true, trim: true },
      adults: { type: Number, required: true, min: 1 },
      children: { type: Number, required: true, min: 0, default: 0 },
      totalGuests: { type: Number, required: true, min: 1 },
      specialRequirements: { type: String, trim: true, maxlength: 1000, default: '' },
    },
    pricing: {
      packageAmount: { type: Number, default: 0, min: 0 },
      hotelAmount: { type: Number, default: 0, min: 0 },
      transportAmount: { type: Number, default: 0, min: 0 },
      totalAmount: { type: Number, required: true, min: 0 },
      currency: { type: String, default: 'INR' },
    },
    status: { type: String, enum: BOOKING_STATUSES, default: 'payment_pending', index: true },
    statusHistory: { type: [statusHistorySchema], default: [] },
    inventoryHeld: { type: Boolean, default: true },
    cancellation: {
      reason: { type: String, default: '' },
      cancelledBy: { type: String, default: '' },
      cancelledAt: { type: Date },
    },
  },
  { timestamps: true }
);

bookingSchema.index({ user: 1, createdAt: -1 });
bookingSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model('Booking', bookingSchema);
