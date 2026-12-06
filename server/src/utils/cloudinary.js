import { v2 as cloudinary } from 'cloudinary';
import { validateImageFiles } from './imageValidation.js';

export const CLOUDINARY_FOLDER = 'campusmart/products';

function getCloudinaryCredentials() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  return { cloudName, apiKey, apiSecret };
}

export function isCloudinaryConfigured() {
  const { cloudName, apiKey, apiSecret } = getCloudinaryCredentials();
  return Boolean(cloudName && apiKey && apiSecret);
}

export function configureCloudinary() {
  const { cloudName, apiKey, apiSecret } = getCloudinaryCredentials();

  if (!cloudName || !apiKey || !apiSecret) {
    console.error(
      'Cloudinary credentials are not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in server/.env.'
    );
    const error = new Error('Image upload service is not configured');
    error.statusCode = 500;
    throw error;
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  return cloudinary;
}

/**
 * Uploads a single validated image buffer to Cloudinary.
 */

export function uploadBufferToCloudinary(buffer, sdk = null) {
  const client = sdk || configureCloudinary();

  return new Promise((resolve, reject) => {
    const stream = client.uploader.upload_stream(
      {
        folder: CLOUDINARY_FOLDER,
        resource_type: 'image',
        allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
      },
      (error, result) => {
        if (error) {
          console.error('Cloudinary upload error:', {
            message: error.message,
            http_code: error.http_code,
            name: error.name,
          });

          const uploadErr = new Error(
            'Failed to upload image to cloud storage'
          );
          uploadErr.statusCode = 502;
          return reject(uploadErr);
        }

        if (!result?.secure_url || !result?.public_id) {
          console.error(
            'Cloudinary returned an incomplete upload response'
          );

          const uploadErr = new Error(
            'Failed to upload image to cloud storage'
          );
          uploadErr.statusCode = 502;
          return reject(uploadErr);
        }

        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );

    stream.end(buffer);
  });
}

/**
 * Validates all image files and uploads them to Cloudinary.
 * Rolls back any already-uploaded images if a later upload fails.
 */
export async function uploadListingImages(
  files,
  {
    existingCount = 0,
    uploadFn = uploadBufferToCloudinary,
    destroyFn = destroyCloudinaryAsset,
  } = {}
) {
  const list = Array.isArray(files) ? files : [];
  if (list.length === 0) {
    return [];
  }

  validateImageFiles(list, existingCount);

  const uploaded = [];

  try {
    for (const file of list) {
      const asset = await uploadFn(file.buffer);
      uploaded.push(asset);
    }
    return uploaded;
  } catch (error) {
    if (uploaded.length > 0) {
      await Promise.allSettled(uploaded.map((asset) => destroyFn(asset.publicId)));
    }
    throw error;
  }
}

export async function destroyCloudinaryAsset(publicId, sdk = null) {
  if (!publicId) {
    return null;
  }
  const client = sdk || configureCloudinary();
  return client.uploader.destroy(publicId, {
    resource_type: 'image',
    invalidate: true,
  });
}

/**
 * Deletes Cloudinary assets that are no longer referenced by any other product.
 * Handles failures safely without throwing after database operations.
 */
export async function deleteUnreferencedCloudinaryImages(
  publicIds,
  {
    excludeProductId = null,
    ProductModel = null,
    destroyFn = destroyCloudinaryAsset,
  } = {}
) {
  const uniqueIds = [...new Set((publicIds || []).filter((id) => typeof id === 'string' && id.trim()))];
  if (uniqueIds.length === 0) {
    return { deleted: [], skipped: [], failed: [] };
  }

  let stillReferenced = new Set();

  if (ProductModel) {
    try {
      const query = {
        'images.publicId': { $in: uniqueIds },
      };
      if (excludeProductId) {
        query._id = { $ne: excludeProductId };
      }
      const referencingProducts = await ProductModel.find(query).select('images.publicId').lean();
      for (const item of referencingProducts) {
        for (const img of item.images || []) {
          if (img?.publicId) {
            stillReferenced.add(img.publicId);
          }
        }
      }
    } catch {
      console.error('Skipping Cloudinary cleanup: database reference lookup failed.');
      return { deleted: [], skipped: [], failed: uniqueIds };
    }
  }

  const toDelete = uniqueIds.filter((id) => !stillReferenced.has(id));
  const skipped = uniqueIds.filter((id) => stillReferenced.has(id));
  const deleted = [];
  const failed = [];

  if (toDelete.length === 0) {
    return { deleted, skipped, failed };
  }

  if (destroyFn === destroyCloudinaryAsset && !isCloudinaryConfigured()) {
    console.error('Skipping Cloudinary cleanup: Cloudinary credentials are not configured.');
    return { deleted, skipped, failed: toDelete };
  }

  const results = await Promise.allSettled(toDelete.map((id) => destroyFn(id)));
  results.forEach((result, index) => {
    const id = toDelete[index];
    if (result.status === 'fulfilled') {
      deleted.push(id);
    } else {
      failed.push(id);
      console.error(`Cloudinary asset cleanup failed for ${id}`);
    }
  });

  return { deleted, skipped, failed };
}
