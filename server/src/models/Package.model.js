import mongoose from 'mongoose';

const itinerarySchema = new mongoose.Schema({ day: Number, title: String, description: String }, { _id: false });

const packageSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true },
    description: { type: String, required: true, trim: true },
    destination: { type: mongoose.Schema.Types.ObjectId, ref: 'Destination', required: true, index: true },
    destinationName: { type: String, trim: true, index: true }, // denormalized for search/filter
    images: [{ type: String, trim: true }],
    coverImage: { type: String, trim: true, default: '' },
    pricePerPerson: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    durationDays: { type: Number, required: true, min: 1 },
    durationNights: { type: Number, required: true, min: 0 },
    availableDates: [{ type: Date }],
    totalSeats: { type: Number, required: true, min: 0 },
    availableSeats: { type: Number, required: true, min: 0 },
    inclusions: [{ type: String, trim: true }],
    exclusions: [{ type: String, trim: true }],
    itinerary: [itinerarySchema],
    accommodationDetails: { type: String, trim: true, default: '' },
    transportationDetails: { type: String, trim: true, default: '' },
    cancellationPolicy: { type: String, trim: true, default: '' },
    category: { type: String, enum: ['budget', 'premium', 'family', 'group', 'vip', 'spiritual', 'custom'], default: 'spiritual', index: true },
    isActive: { type: Boolean, default: true, index: true },
    isFeatured: { type: Boolean, default: false, index: true },
    isSample: { type: Boolean, default: false, index: true },
    averageRating: { type: Number, default: 0, min: 0, max: 5 },
    reviewsCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

packageSchema.index({ title: 'text', description: 'text', destinationName: 'text', category: 'text' });

export default mongoose.model('Package', packageSchema);
