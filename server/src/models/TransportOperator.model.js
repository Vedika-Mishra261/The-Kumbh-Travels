import mongoose from 'mongoose';

const transportOperatorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    code: { type: String, required: true, uppercase: true, trim: true },
    contactPerson: { type: String, trim: true, maxlength: 100, default: '' },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    email: { type: String, trim: true, lowercase: true, maxlength: 120, default: '' },
    gstNumber: { type: String, trim: true, uppercase: true, maxlength: 20, default: '' },
    city: { type: String, trim: true, maxlength: 80, default: '' },
    address: { type: String, trim: true, maxlength: 300, default: '' },
    permitNumber: { type: String, trim: true, uppercase: true, maxlength: 60, default: '' },
    commissionPercent: { type: Number, min: 0, max: 50, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { timestamps: true }
);

transportOperatorSchema.index({ code: 1 }, { unique: true });
transportOperatorSchema.index({ name: 1 });

export default mongoose.model('TransportOperator', transportOperatorSchema);
