import mongoose from 'mongoose';

const destinationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    slug: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true },
    state: { type: String, trim: true, default: '' },
    country: { type: String, trim: true, default: 'India' },
    description: { type: String, trim: true, default: '' },
    image: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export default mongoose.model('Destination', destinationSchema);
