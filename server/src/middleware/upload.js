import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';
import { MAX_IMAGE_BYTES, MAX_IMAGES_PER_REQUEST } from '../config/uploads.js';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: MAX_IMAGES_PER_REQUEST, fields: 20 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      return cb(new ApiError(400, 'Only JPEG, PNG, WebP, or AVIF images are allowed'));
    }
    cb(null, true);
  },
});

export const uploadImagesMiddleware = (fieldName = 'images', maxCount = MAX_IMAGES_PER_REQUEST) => (req, res, next) => {
  const handler = imageUpload.array(fieldName, maxCount);
  handler(req, res, (err) => {
    if (!err) return next();
    if (err instanceof ApiError) return next(err);
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') return next(new ApiError(400, 'Each image must be 4 MB or smaller'));
      if (err.code === 'LIMIT_FILE_COUNT') return next(new ApiError(400, `You can upload up to ${maxCount} images at a time`));
      if (err.code === 'LIMIT_UNEXPECTED_FILE') return next(new ApiError(400, `Unexpected file field. Use "${fieldName}" for image files`));
      return next(new ApiError(400, `Image upload failed: ${err.message}`));
    }
    next(err);
  });
};
