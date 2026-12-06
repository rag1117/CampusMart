export const MAX_IMAGES_PER_LISTING = 5;
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * Detects actual image format from file magic bytes (not filename or MIME header).
 * @param {Buffer} buffer
 * @returns {'jpeg' | 'png' | 'webp' | null}
 */
export function detectImageFormat(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpeg';
  }

  if (buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return 'png';
  }

  if (
    buffer.length >= 16 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }

  return null;
}

/**
 * Validates uploaded image files for count, size, MIME type, and actual image bytes.
 * Throws an error with statusCode 400 on the first validation violation.
 * @param {Array} files
 * @param {number} existingCount
 */
export function validateImageFiles(files, existingCount = 0) {
  const list = Array.isArray(files) ? files : [];

  if (existingCount + list.length > MAX_IMAGES_PER_LISTING) {
    const err = new Error(`You can attach at most ${MAX_IMAGES_PER_LISTING} images per listing`);
    err.statusCode = 400;
    throw err;
  }

  for (const file of list) {
    if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
      const err = new Error('Uploaded image file is empty or unreadable');
      err.statusCode = 400;
      throw err;
    }

    if (file.buffer.length > MAX_IMAGE_SIZE_BYTES || file.size > MAX_IMAGE_SIZE_BYTES) {
      const err = new Error('Each image must be 5 MB or smaller');
      err.statusCode = 400;
      throw err;
    }

    const mime = String(file.mimetype || '').toLowerCase();
    if (mime && !ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
      const err = new Error('Only JPG, JPEG, PNG, and WEBP images are supported');
      err.statusCode = 400;
      throw err;
    }

    const detected = detectImageFormat(file.buffer);
    if (!detected) {
      const err = new Error('Uploaded file is not a valid JPG, PNG, or WEBP image');
      err.statusCode = 400;
      throw err;
    }
  }
}
