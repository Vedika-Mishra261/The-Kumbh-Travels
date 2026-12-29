import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    package: { type: mongoose.Schema.Types.ObjectId, ref: 'Package', required: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
    rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
    comment: { type: String, required: true, trim: true, minlength: 10, maxlength: 1500 },
    status: { type: String, enum: ['approved', 'hidden'], default: 'approved', index: true },
    adminReply: { type: String, trim: true, maxlength: 1500, default: '' },
    adminRepliedAt: { type: Date },
    helpfulCount: { type: Number, default: 0, min: 0 },
    helpfulBy: { type: [mongoose.Schema.Types.ObjectId], ref: 'User', default: [], select: false },
  },
  { timestamps: true }
);

reviewSchema.index({ user: 1, package: 1 }, { unique: true });
reviewSchema.index({ package: 1, status: 1, createdAt: -1 });

export default mongoose.model('Review', reviewSchema);
