import Review from '../models/Review.model.js';
import Package from '../models/Package.model.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  REVIEW_ELIGIBLE_BOOKING_STATUSES,
  findEligibleBooking,
  recalculatePackageRating,
  getPackageReviewSummary,
  toPublicReview,
} from '../services/review.service.js';

const isObjectId = (v) => /^[a-fA-F0-9]{24}$/.test(String(v || ''));

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const listPackageReviews = asyncHandler(async (req, res) => {
  const { packageId } = req.params;
  if (!isObjectId(packageId)) throw new ApiError(404, 'Package not found');
  const pkg = await Package.findOne({ _id: packageId, isActive: true }, '_id averageRating reviewsCount');
  if (!pkg) throw new ApiError(404, 'Package not found');

  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 6, 1), 30);
  const sortMap = {
    newest: { createdAt: -1 },
    highest: { rating: -1, createdAt: -1 },
    lowest: { rating: 1, createdAt: -1 },
    helpful: { helpfulCount: -1, createdAt: -1 },
  };
  const sort = sortMap[req.query.sort] || sortMap.newest;

  const [reviews, total, summary, myReviewDoc] = await Promise.all([
    Review.find({ package: packageId, status: 'approved' })
      .select('+helpfulBy')
      .populate('user', 'name')
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit),
    Review.countDocuments({ package: packageId, status: 'approved' }),
    getPackageReviewSummary(packageId),
    req.user ? Review.findOne({ user: req.user._id, package: packageId }) : Promise.resolve(null),
  ]);

  res.json({
    success: true,
    data: {
      reviews: reviews.map((r) => toPublicReview(r, req.user?._id)),
      summary,
      myReview: myReviewDoc ? toPublicReview(myReviewDoc, req.user?._id) : null,
      pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) },
    },
  });
});

export const getReviewEligibility = asyncHandler(async (req, res) => {
  const { packageId } = req.params;
  if (!isObjectId(packageId)) throw new ApiError(404, 'Package not found');
  const pkg = await Package.findOne({ _id: packageId, isActive: true }, '_id');
  if (!pkg) throw new ApiError(404, 'Package not found');

  const existing = await Review.findOne({ user: req.user._id, package: packageId });
  if (existing) {
    return res.json({
      success: true,
      data: {
        eligible: false,
        hasReviewed: true,
        reason: 'You have already reviewed this package. You can edit or delete your review.',
        review: toPublicReview(existing, req.user._id),
      },
    });
  }

  const booking = await findEligibleBooking(req.user._id, packageId);
  res.json({
    success: true,
    data: booking
      ? { eligible: true, hasReviewed: false, reason: '', bookingId: booking._id }
      : {
          eligible: false,
          hasReviewed: false,
          reason: 'Reviews are for verified travellers. You can review once you have a confirmed booking for this package.',
          eligibleBookingStatuses: REVIEW_ELIGIBLE_BOOKING_STATUSES,
        },
  });
});

export const createReview = asyncHandler(async (req, res) => {
  const { packageId, rating, comment } = req.validated.body;
  const pkg = await Package.findOne({ _id: packageId, isActive: true });
  if (!pkg) throw new ApiError(404, 'Package not found or inactive');

  const existing = await Review.findOne({ user: req.user._id, package: packageId });
  if (existing) throw new ApiError(409, 'You have already reviewed this package. Edit your existing review instead.');

  const booking = await findEligibleBooking(req.user._id, packageId);
  if (!booking) {
    throw new ApiError(403, 'Only travellers with a confirmed booking for this package can write a review');
  }

  let review;
  try {
    review = await Review.create({
      user: req.user._id,
      package: pkg._id,
      booking: booking._id,
      rating,
      comment,
    });
  } catch (err) {
    if (err?.code === 11000) throw new ApiError(409, 'You have already reviewed this package');
    throw err;
  }

  await recalculatePackageRating(pkg._id);
  review.user = req.user;
  res.status(201).json({
    success: true,
    message: 'Review submitted. Thank you for sharing your experience.',
    data: { review: toPublicReview(review, req.user._id) },
  });
});

export const updateReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) throw new ApiError(404, 'Review not found');
  if (String(review.user) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only edit your own review');
  }

  const { rating, comment } = req.validated.body;
  if (rating !== undefined) review.rating = rating;
  if (comment !== undefined) review.comment = comment;
  await review.save();
  await recalculatePackageRating(review.package);

  review.user = req.user;
  res.json({ success: true, message: 'Review updated', data: { review: toPublicReview(review, req.user._id) } });
});

export const deleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) throw new ApiError(404, 'Review not found');
  if (req.user.role !== 'admin' && String(review.user) !== String(req.user._id)) {
    throw new ApiError(403, 'You do not have permission to delete this review');
  }
  const packageId = review.package;
  await review.deleteOne();
  await recalculatePackageRating(packageId);
  res.json({ success: true, message: 'Review deleted' });
});

export const toggleHelpful = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id).select('+helpfulBy');
  if (!review) throw new ApiError(404, 'Review not found');
  if (String(review.user) === String(req.user._id)) {
    throw new ApiError(400, 'You cannot mark your own review as helpful');
  }
  const uid = String(req.user._id);
  const idx = review.helpfulBy.findIndex((id) => String(id) === uid);
  let isHelpful;
  if (idx >= 0) {
    review.helpfulBy.splice(idx, 1);
    isHelpful = false;
  } else {
    review.helpfulBy.push(req.user._id);
    isHelpful = true;
  }
  review.helpfulCount = review.helpfulBy.length;
  await review.save();
  res.json({ success: true, data: { helpfulCount: review.helpfulCount, isHelpful } });
});

export const adminListReviews = asyncHandler(async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 15, 1), 100);
  const filter = {};
  if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
  if (req.query.packageId && isObjectId(req.query.packageId)) filter.package = req.query.packageId;
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
    filter.$or = [{ comment: rx }, { adminReply: rx }];
  }

  const [reviews, total, counts] = await Promise.all([
    Review.find(filter)
      .populate('user', 'name email')
      .populate('package', 'title slug')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Review.countDocuments(filter),
    Review.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);

  res.json({
    success: true,
    data: {
      reviews,
      statusCounts: counts.reduce((acc, c) => ({ ...acc, [c._id]: c.count }), {}),
      pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) },
    },
  });
});

export const adminUpdateReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) throw new ApiError(404, 'Review not found');

  const { status, adminReply } = req.validated.body;
  if (status !== undefined) review.status = status;
  if (adminReply !== undefined) {
    review.adminReply = adminReply;
    review.adminRepliedAt = adminReply ? new Date() : undefined;
  }
  await review.save();
  await recalculatePackageRating(review.package);
  await review.populate([
    { path: 'user', select: 'name email' },
    { path: 'package', select: 'title slug' },
  ]);
  res.json({ success: true, message: 'Review updated', data: { review } });
});
