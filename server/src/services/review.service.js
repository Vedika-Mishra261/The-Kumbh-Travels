import mongoose from 'mongoose';
import Review from '../models/Review.model.js';
import Booking from '../models/Booking.model.js';
import Package from '../models/Package.model.js';

export const REVIEW_ELIGIBLE_BOOKING_STATUSES = ['confirmed', 'refunded'];

export const findEligibleBooking = (userId, packageId) =>
  Booking.findOne({
    user: userId,
    package: packageId,
    status: { $in: REVIEW_ELIGIBLE_BOOKING_STATUSES },
  }).sort({ travelDate: -1, createdAt: -1 });

export const recalculatePackageRating = async (packageId) => {
  const [agg] = await Review.aggregate([
    { $match: { package: new mongoose.Types.ObjectId(String(packageId)), status: 'approved' } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  const averageRating = agg ? Math.round(agg.avg * 10) / 10 : 0;
  const reviewsCount = agg ? agg.count : 0;
  await Package.updateOne({ _id: packageId }, { $set: { averageRating, reviewsCount } });
  return { averageRating, reviewsCount };
};

export const getPackageReviewSummary = async (packageId) => {
  const [res] = await Review.aggregate([
    { $match: { package: new mongoose.Types.ObjectId(String(packageId)), status: 'approved' } },
    {
      $facet: {
        stats: [{ $group: { _id: null, avg: { $avg: '$rating' }, total: { $sum: 1 } } }],
        dist: [{ $group: { _id: '$rating', count: { $sum: 1 } } }],
      },
    },
  ]);
  const stats = res?.stats?.[0];
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const row of res?.dist || []) distribution[row._id] = row.count;
  return {
    averageRating: stats ? Math.round(stats.avg * 10) / 10 : 0,
    reviewsCount: stats ? stats.total : 0,
    distribution,
  };
};

const formatPublicReviewerName = (fullName = 'Traveller') => {
  const parts = String(fullName).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Traveller';
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
};

export const toPublicReview = (review, viewerId = null) => {
  const doc = review.toObject ? review.toObject() : review;
  const reviewerId = doc.user?._id || doc.user;
  const voterIds = (doc.helpfulBy || []).map((id) => String(id));
  return {
    id: doc._id,
    rating: doc.rating,
    comment: doc.comment,
    status: doc.status,
    adminReply: doc.adminReply || '',
    adminRepliedAt: doc.adminRepliedAt || null,
    helpfulCount: doc.helpfulCount || 0,
    isHelpful: viewerId ? voterIds.includes(String(viewerId)) : false,
    isMine: viewerId ? String(reviewerId) === String(viewerId) : false,
    reviewerName: formatPublicReviewerName(doc.user?.name || 'Traveller'),
    isVerified: true,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
};
