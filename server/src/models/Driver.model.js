import mongoose from 'mongoose';
import { DRIVER_STATUSES } from '../services/fleet.constants.js';

const driverSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, required: true, trim: true, maxlength: 20, index: true },
    licenseNumber: { type: String, required: true, uppercase: true, trim: true },
    licenseExpiry: { type: Date, default: null },
    licenseCategories: { type: [String], default: [] },
    experienceYears: { type: Number, min: 0, max: 60, default: 0 },
    alternatePhone: { type: String, trim: true, maxlength: 20, default: '' },
    email: { type: String, trim: true, lowercase: true, maxlength: 120, default: '' },
    address: { type: String, trim: true, maxlength: 300, default: '' },
    emergencyContact: { type: String, trim: true, maxlength: 20, default: '' },
    languages: { type: [String], default: ['Hindi'] },
    status: { type: String, enum: DRIVER_STATUSES, default: 'available', index: true },
    isActive: { type: Boolean, default: true, index: true },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { timestamps: true }
);

driverSchema.index({ licenseNumber: 1 }, { unique: true });

export default mongoose.model('Driver', driverSchema);
