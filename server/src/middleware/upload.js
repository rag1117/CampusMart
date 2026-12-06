import multer from 'multer';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGES_PER_LISTING,
  MAX_IMAGE_SIZE_BYTES,
} from '../utils/imageValidation.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: MAX_IMAGES_PER_LISTING,
  },
  fileFilter(_req, file, cb) {
    const mime = String(file.mimetype || '').toLowerCase();
    if (!ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
      const error = new Error('Only JPG, JPEG, PNG, and WEBP images are supported');
      error.statusCode = 400;
      return cb(error);
    }
    return cb(null, true);
  },
});

const parseImages = upload.array('images', MAX_IMAGES_PER_LISTING);

/**
 * Parses multipart/form-data image uploads into req.files while leaving
 * standard application/json requests untouched.
 */
export function handleProductImagesUpload(req, res, next) {
  if (!req.is('multipart/form-data')) {
    return next();
  }

  return parseImages(req, res, (err) => {
    if (!err) {
      return next();
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        err.statusCode = 400;
        err.message = 'Each image must be 5 MB or smaller';
      } else if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
        err.statusCode = 400;
        err.message = `You can upload at most ${MAX_IMAGES_PER_LISTING} images per listing`;
      } else {
        err.statusCode = 400;
      }
    }

    return next(err);
  });
}
