import mongoose from 'mongoose';

const hotelSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true },
    city: { type: String, required: true, trim: true, index: true },
    area: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
    images: [{ type: String, trim: true }],
    facilities: [{ type: String, trim: true }],
    checkInTime: { type: String, trim: true, default: '12:00 PM' },
    checkOutTime: { type: String, trim: true, default: '11:00 AM' },
    starRating: { type: Number, min: 1, max: 5, default: 3 },
    isActive: { type: Boolean, default: true, index: true },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

hotelSchema.index({ name: 'text', city: 'text', description: 'text' });

export default mongoose.model('Hotel', hotelSchema);
