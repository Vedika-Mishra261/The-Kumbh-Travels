import crypto from 'crypto';
import Enquiry, { ENQUIRY_STATUSES } from '../models/Enquiry.model.js';
import Package from '../models/Package.model.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  sendEnquiryAcknowledgementEmail,
  sendEnquiryAdminAlertEmail,
  sendEnquiryReplyEmail,
} from '../services/email.service.js';

const makeReferenceId = () => {
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `ENQ-${day}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
};

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const toPublicTracking = (doc) => ({
  referenceId: doc.referenceId,
  subject: doc.subject,
  status: doc.status,
  packageTitle: doc.packageTitle || '',
  customerReply: doc.customerReply || '',
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

const toOwnerView = (doc) => ({
  id: doc._id,
  referenceId: doc.referenceId,
  subject: doc.subject,
  message: doc.message,
  status: doc.status,
  package: doc.package || null,
  packageTitle: doc.packageTitle || '',
  customerReply: doc.customerReply || '',
  customerRepliedAt: doc.customerRepliedAt || null,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

export const createEnquiry = asyncHandler(async (req, res) => {
  const { name, email, phone = '', subject, message, packageId = '' } = req.validated.body;

  let pkg = null;
  if (packageId) {
    pkg = await Package.findOne({ _id: packageId, isActive: true }, 'title');
    if (!pkg) throw new ApiError(400, 'Selected package is not available. Please remove package selection or choose another.');
  }

  let enquiry = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      enquiry = await Enquiry.create({
        referenceId: makeReferenceId(),
        user: req.user?._id || null,
        name,
        email,
        phone: phone || '',
        subject,
        message,
        package: pkg?._id,
        packageTitle: pkg?.title || '',
      });
      break;
    } catch (err) {
      if (err?.code === 11000 && attempt < 4) continue;
      throw err;
    }
  }

  const [ack, adminAlert] = await Promise.all([
    sendEnquiryAcknowledgementEmail(enquiry),
    sendEnquiryAdminAlertEmail(enquiry),
  ]);

  const msg = ack.sent
    ? 'Your enquiry has been received and a confirmation email has been sent to your inbox.'
    : 'Your enquiry has been saved with our support team. Automated email confirmation is currently unavailable, so please save your Reference ID to track your enquiry here.';

  res.status(201).json({
    success: true,
    message: msg,
    data: {
      referenceId: enquiry.referenceId,
      status: enquiry.status,
      createdAt: enquiry.createdAt,
      emailSent: ack.sent,
      adminAlertSent: adminAlert.sent,
    },
  });
});

export const trackEnquiry = asyncHandler(async (req, res) => {
  const { referenceId, email } = req.validated.query;
  const enquiry = await Enquiry.findOne({ referenceId: referenceId.toUpperCase(), email });
  if (!enquiry) {
    throw new ApiError(404, 'No enquiry matches that Reference ID and email address');
  }
  res.json({ success: true, data: { enquiry: toPublicTracking(enquiry) } });
});

export const listMyEnquiries = asyncHandler(async (req, res) => {
  const enquiries = await Enquiry.find({
    $or: [{ user: req.user._id }, { email: String(req.user.email).toLowerCase() }],
  })
    .sort({ createdAt: -1 })
    .limit(50);

  res.json({
    success: true,
    data: { enquiries: enquiries.map(toOwnerView) },
  });
});

export const adminListEnquiries = asyncHandler(async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 15, 1), 100);
  const filter = {};
  if (req.query.status && req.query.status !== 'all' && ENQUIRY_STATUSES.includes(req.query.status)) {
    filter.status = req.query.status;
  }
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
    filter.$or = [{ referenceId: rx }, { subject: rx }, { name: rx }, { email: rx }, { packageTitle: rx }];
  }

  const [enquiries, total, statusAgg] = await Promise.all([
    Enquiry.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Enquiry.countDocuments(filter),
    Enquiry.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);

  const statusCounts = statusAgg.reduce((acc, row) => ({ ...acc, [row._id]: row.count }), {});

  res.json({
    success: true,
    data: {
      enquiries,
      statusCounts,
      pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) },
    },
  });
});

export const adminUpdateEnquiry = asyncHandler(async (req, res) => {
  const enquiry = await Enquiry.findById(req.params.id);
  if (!enquiry) throw new ApiError(404, 'Enquiry not found');

  const { status, customerReply, internalNote, notifyCustomer = false } = req.validated.body;
  if (status !== undefined) enquiry.status = status;
  if (customerReply !== undefined && customerReply !== enquiry.customerReply) {
    enquiry.customerReply = customerReply;
    enquiry.customerRepliedAt = customerReply ? new Date() : undefined;
  }
  if (internalNote) {
    enquiry.internalNotes.push({ note: internalNote, addedBy: req.user._id, createdAt: new Date() });
    if (enquiry.internalNotes.length > 50) enquiry.internalNotes = enquiry.internalNotes.slice(-50);
  }

  await enquiry.save();

  let emailResult = null;
  if (notifyCustomer) {
    emailResult = await sendEnquiryReplyEmail(enquiry);
  }

  let message = 'Enquiry updated';
  if (notifyCustomer) {
    message += emailResult?.sent ? ' and customer notified by email.' : ' — however the customer email was NOT sent (check SMTP settings).';
  }

  res.json({
    success: true,
    message,
    data: {
      enquiry,
      emailSent: Boolean(emailResult?.sent),
      emailReason: emailResult?.reason || null,
      notificationRequested: Boolean(notifyCustomer),
    },
  });
});
