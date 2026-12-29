import mongoose from 'mongoose';

const roomSchema = new mongoose.Schema(
  {
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel', required: true, index: true },
    type: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    pricePerNight: { type: Number, required: true, min: 0 },
    totalRooms: { type: Number, required: true, min: 0 },
    availableRooms: { type: Number, required: true, min: 0 },
    maxGuests: { type: Number, required: true, min: 1, default: 2 },
    amenities: [{ type: String, trim: true }],
    images: [{ type: String, trim: true }],
    isActive: { type: Boolean, default: true, index: true },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

roomSchema.index({ hotel: 1, isActive: 1 });

export default mongoose.model('Room', roomSchema);
