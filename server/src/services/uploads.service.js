import Vehicle from '../models/Vehicle.model.js';
import Hotel from '../models/Hotel.model.js';
import Room from '../models/Room.model.js';
import Package from '../models/Package.model.js';
import Destination from '../models/Destination.model.js';
import { ApiError } from '../utils/ApiError.js';
import {
  sniffImageFormat,
  writeVerifiedImage,
  unlinkLocalUpload,
  isLocalUploadUrl,
  MAX_IMAGE_BYTES,
} from '../config/uploads.js';

export const isImageReferenced = async (url) => {
  if (!url || typeof url !== 'string') return false;
  const [vehicle, hotel, room, pkg, dest] = await Promise.all([
    Vehicle.exists({ images: url }),
    Hotel.exists({ images: url }),
    Room.exists({ images: url }),
    Package.exists({ $or: [{ images: url }, { coverImage: url }] }),
    Destination.exists({ image: url }),
  ]);
  return Boolean(vehicle || hotel || room || pkg || dest);
};

export const writeUploadedBuffers = async (files) => {
  if (!Array.isArray(files) || files.length === 0) {
    throw new ApiError(400, 'Upload at least one image file (field name: images)');
  }
  const prepared = [];
  for (const file of files) {
    if (!file.buffer || file.buffer.length === 0) {
      throw new ApiError(400, `File "${file.originalname}" is empty`);
    }
    if (file.buffer.length > MAX_IMAGE_BYTES) {
      throw new ApiError(400, `File "${file.originalname}" exceeds the 4 MB size limit`);
    }
    const format = sniffImageFormat(file.buffer);
    if (!format) {
      throw new ApiError(
        400,
        `File "${file.originalname}" is not a genuine JPEG, PNG, WebP, or AVIF image (file signature check failed)`
      );
    }
    prepared.push({ file, format });
  }

  const written = [];
  try {
    const results = [];
    for (const item of prepared) {
      const saved = await writeVerifiedImage(item.file.buffer, item.format.ext);
      written.push(saved.url);
      results.push({ url: saved.url, size: item.file.buffer.length, mimeType: item.format.mimeType });
    }
    return results;
  } catch (err) {
    await Promise.all(written.map((u) => unlinkLocalUpload(u).catch(() => false)));
    throw err;
  }
};

export const deleteImageIfUnreferenced = async (url) => {
  if (!url || typeof url !== 'string') {
    throw new ApiError(400, 'An image URL is required');
  }
  const referenced = await isImageReferenced(url);
  if (referenced) {
    throw new ApiError(409, 'This image is still used by a vehicle, hotel, room, package, or destination. Remove it from that item first.');
  }
  if (!isLocalUploadUrl(url)) {
    return { deleted: false, external: true, message: 'External image URL is not stored on this server' };
  }
  const removed = await unlinkLocalUpload(url);
  return { deleted: removed, external: false };
};

export const cleanupUnreferencedLocalImages = async (urls) => {
  for (const url of urls || []) {
    if (!isLocalUploadUrl(url)) continue;
    const referenced = await isImageReferenced(url);
    if (!referenced) await unlinkLocalUpload(url).catch(() => false);
  }
};
