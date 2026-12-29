import User from '../models/User.model.js';
import Package from '../models/Package.model.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const MAX_SAVED = 50;
const isObjectId = (v) => /^[a-fA-F0-9]{24}$/.test(String(v || ''));

const getSavedIds = async (userId) => {
  const doc = await User.findById(userId).select('savedPackages').lean();
  return (doc?.savedPackages || []).map((id) => String(id));
};

export const getWishlistIds = asyncHandler(async (req, res) => {
  const ids = await getSavedIds(req.user._id);
  res.json({ success: true, data: { ids } });
});

export const getWishlist = asyncHandler(async (req, res) => {
  const ids = await getSavedIds(req.user._id);
  const docs = await Package.find({ _id: { $in: ids }, isActive: true })
    .populate('destination', 'name slug state')
    .lean();
  const byId = new Map(docs.map((p) => [String(p._id), p]));
  const items = [...ids].reverse().map((id) => byId.get(id)).filter(Boolean);
  res.json({ success: true, data: { items, ids, count: items.length } });
});

export const addToWishlist = asyncHandler(async (req, res) => {
  const { packageId } = req.params;
  if (!isObjectId(packageId)) throw new ApiError(400, 'Invalid package ID');
  const pkg = await Package.findOne({ _id: packageId, isActive: true }, '_id');
  if (!pkg) throw new ApiError(404, 'Package not found or inactive');

  const existingIds = await getSavedIds(req.user._id);
  if (!existingIds.includes(String(packageId)) && existingIds.length >= MAX_SAVED) {
    throw new ApiError(400, `Wishlist can hold up to ${MAX_SAVED} packages. Remove one before adding another.`);
  }

  await User.updateOne({ _id: req.user._id }, { $addToSet: { savedPackages: packageId } });
  const ids = await getSavedIds(req.user._id);
  res.json({ success: true, message: 'Saved to wishlist', data: { saved: true, ids } });
});

export const removeFromWishlist = asyncHandler(async (req, res) => {
  const { packageId } = req.params;
  if (!isObjectId(packageId)) throw new ApiError(400, 'Invalid package ID');
  await User.updateOne({ _id: req.user._id }, { $pull: { savedPackages: packageId } });
  const ids = await getSavedIds(req.user._id);
  res.json({ success: true, message: 'Removed from wishlist', data: { saved: false, ids } });
});
