import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { writeUploadedBuffers, deleteImageIfUnreferenced } from '../services/uploads.service.js';

export const uploadImagesHandler = asyncHandler(async (req, res) => {
  if (!req.files || req.files.length === 0) {
    throw new ApiError(400, 'Upload at least one image file in the "images" field');
  }
  const images = await writeUploadedBuffers(req.files);
  res.status(201).json({ success: true, message: `${images.length} image(s) uploaded`, data: { images } });
});

export const deleteUploadedImageHandler = asyncHandler(async (req, res) => {
  const result = await deleteImageIfUnreferenced(req.validated.body.url);
  res.json({
    success: true,
    message: result.deleted ? 'Image deleted' : result.message || 'Image not stored locally',
    data: result,
  });
});
