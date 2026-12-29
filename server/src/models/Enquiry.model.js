import mongoose from 'mongoose';

const noteSchema = new mongoose.Schema(
  {
    note: { type: String, required: true, trim: true, maxlength: 1000 },
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const enquirySchema = new mongoose.Schema(
  {
    referenceId: { type: String, required: true, unique: true, uppercase: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, trim: true, lowercase: true, index: true },
    phone: { type: String, trim: true, default: '', maxlength: 20 },
    subject: { type: String, required: true, trim: true, maxlength: 120 },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    package: { type: mongoose.Schema.Types.ObjectId, ref: 'Package' },
    packageTitle: { type: String, trim: true, default: '' },
    status: { type: String, enum: ['new', 'in_progress', 'resolved', 'closed'], default: 'new', index: true },
    customerReply: { type: String, trim: true, maxlength: 3000, default: '' },
    customerRepliedAt: { type: Date },
    internalNotes: { type: [noteSchema], default: [] },
  },
  { timestamps: true }
);

export const ENQUIRY_STATUSES = ['new', 'in_progress', 'resolved', 'closed'];

export default mongoose.model('Enquiry', enquirySchema);
