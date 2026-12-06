import express from 'express';
import { Product, PRODUCT_CONDITIONS } from '../models/Product.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { handleProductImagesUpload } from '../middleware/upload.js';
import {
  deleteUnreferencedCloudinaryImages,
  uploadListingImages,
} from '../utils/cloudinary.js';
import { validateImageFiles } from '../utils/imageValidation.js';

const BASIC_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseNonNegativePrice(raw) {
  if (raw === undefined || raw === null || raw === '' || typeof raw === 'boolean') {
    return null;
  }
  const numeric = Number(raw);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return null;
  }
  return numeric;
}

function parseStrictBoolean(raw) {
  if (raw === true || raw === 'true') {
    return { valid: true, value: true };
  }
  if (raw === false || raw === 'false') {
    return { valid: true, value: false };
  }
  return { valid: false, value: false };
}

function validateContactEmail(raw) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) {
    return { valid: true, value: '' };
  }
  if (trimmed.length > 254 || !BASIC_EMAIL_PATTERN.test(trimmed)) {
    return { valid: false, value: '' };
  }
  return { valid: true, value: trimmed };
}

function buildProductQuery(queryParams) {
  const filter = { isActive: true };

  const { search, category, minPrice, maxPrice, condition } = queryParams;

  if (category && category !== 'all') {
    filter.category = category;
  }

  if (condition && condition !== 'all') {
    filter.condition = condition;
  }

  if (minPrice !== undefined && minPrice !== '') {
    const min = Number(minPrice);
    if (Number.isFinite(min)) {
      filter.price = { ...filter.price, $gte: min };
    }
  }

  if (maxPrice !== undefined && maxPrice !== '') {
    const max = Number(maxPrice);
    if (Number.isFinite(max)) {
      filter.price = { ...filter.price, $lte: max };
    }
  }

  if (search && search.trim()) {
    filter.$text = { $search: search.trim() };
  }

  return filter;
}

function parseRemovePublicIds(raw) {
  if (!raw) {
    return new Set();
  }
  if (Array.isArray(raw)) {
    return new Set(raw.map((value) => String(value).trim()).filter(Boolean));
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) {
      return new Set();
    }
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return new Set(parsed.map((value) => String(value).trim()).filter(Boolean));
        }
      } catch {
        return new Set();
      }
    }
    return new Set([trimmed]);
  }
  return new Set();
}

export function createProductsRouter({
  ProductModel = Product,
  authMiddleware = requireAuth,
  uploadMiddleware = handleProductImagesUpload,
  uploadImagesFn = uploadListingImages,
  deleteImagesFn = deleteUnreferencedCloudinaryImages,
} = {}) {
  const router = express.Router();

  router.get(
    '/meta/categories',
    asyncHandler(async (req, res) => {
      const categories = await ProductModel.distinct('category', { isActive: true });
      res.json({ categories: categories.sort(), conditions: PRODUCT_CONDITIONS });
    })
  );

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const filter = buildProductQuery(req.query);
      const products = await ProductModel.find(filter)
        .populate('seller', 'name email college')
        .sort({ createdAt: -1 })
        .limit(100);

      res.json({ products });
    })
  );

  router.get(
    '/mine',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const products = await ProductModel.find({ seller: req.user._id }).sort({ createdAt: -1 });
      res.json({ products });
    })
  );

  router.get(
    '/:id',
    asyncHandler(async (req, res) => {
      const product = await ProductModel.findById(req.params.id).populate(
        'seller',
        'name email college'
      );

      if (!product || !product.isActive) {
        return res.status(404).json({ message: 'Product not found' });
      }

      res.json({ product });
    })
  );

  router.post(
    '/',
    authMiddleware,
    uploadMiddleware,
    asyncHandler(async (req, res) => {
      const { title, description, price, category, condition, contactEmail } = req.body || {};

      const trimmedTitle = typeof title === 'string' ? title.trim() : '';
      const trimmedDescription = typeof description === 'string' ? description.trim() : '';
      const trimmedCategory = typeof category === 'string' ? category.trim() : '';

      if (!trimmedTitle || !trimmedDescription || !trimmedCategory || price === undefined) {
        return res.status(400).json({
          message: 'Title, description, price, and category are required',
        });
      }

      if (trimmedTitle.length > 120) {
        return res.status(400).json({ message: 'Title must be 120 characters or fewer' });
      }
      if (trimmedDescription.length > 2000) {
        return res.status(400).json({ message: 'Description must be 2000 characters or fewer' });
      }
      if (trimmedCategory.length > 60) {
        return res.status(400).json({ message: 'Category must be 60 characters or fewer' });
      }

      const numericPrice = parseNonNegativePrice(price);
      if (numericPrice === null) {
        return res.status(400).json({ message: 'Price must be a valid non-negative number' });
      }

      const resolvedCondition = condition || 'Good';
      if (!PRODUCT_CONDITIONS.includes(resolvedCondition)) {
        return res.status(400).json({ message: 'Invalid product condition' });
      }

      const emailCheck = validateContactEmail(contactEmail);
      if (!emailCheck.valid) {
        return res.status(400).json({ message: 'Please provide a valid contact email' });
      }

      const files = Array.isArray(req.files) ? req.files : [];
      validateImageFiles(files, 0);

      const uploadedImages =
        files.length > 0 ? await uploadImagesFn(files, { existingCount: 0 }) : [];

      let product;
      try {
        product = await ProductModel.create({
          title: trimmedTitle,
          description: trimmedDescription,
          price: numericPrice,
          category: trimmedCategory,
          condition: resolvedCondition,
          images: uploadedImages,
          contactEmail: emailCheck.value || req.user.email,
          seller: req.user._id,
        });
      } catch (error) {
        if (uploadedImages.length > 0) {
          await deleteImagesFn(
            uploadedImages.map((img) => img.publicId),
            { ProductModel }
          );
        }
        throw error;
      }

      await product.populate('seller', 'name email college');

      res.status(201).json({ product });
    })
  );

  router.put(
    '/:id',
    authMiddleware,
    uploadMiddleware,
    asyncHandler(async (req, res) => {
      const product = await ProductModel.findById(req.params.id);

      if (!product) {
        return res.status(404).json({ message: 'Product not found' });
      }

      if (product.seller.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'You can only edit your own listings' });
      }

      const {
        title,
        description,
        price,
        category,
        condition,
        contactEmail,
        isActive,
        removePublicIds,
      } = req.body || {};

      if (title !== undefined) {
        const trimmedTitle = typeof title === 'string' ? title.trim() : '';
        if (!trimmedTitle) {
          return res.status(400).json({ message: 'Title is required' });
        }
        if (trimmedTitle.length > 120) {
          return res.status(400).json({ message: 'Title must be 120 characters or fewer' });
        }
        product.title = trimmedTitle;
      }

      if (description !== undefined) {
        const trimmedDescription = typeof description === 'string' ? description.trim() : '';
        if (!trimmedDescription) {
          return res.status(400).json({ message: 'Description is required' });
        }
        if (trimmedDescription.length > 2000) {
          return res.status(400).json({ message: 'Description must be 2000 characters or fewer' });
        }
        product.description = trimmedDescription;
      }

      if (category !== undefined) {
        const trimmedCategory = typeof category === 'string' ? category.trim() : '';
        if (!trimmedCategory) {
          return res.status(400).json({ message: 'Category is required' });
        }
        if (trimmedCategory.length > 60) {
          return res.status(400).json({ message: 'Category must be 60 characters or fewer' });
        }
        product.category = trimmedCategory;
      }

      if (condition !== undefined) {
        if (!PRODUCT_CONDITIONS.includes(condition)) {
          return res.status(400).json({ message: 'Invalid product condition' });
        }
        product.condition = condition;
      }

      if (contactEmail !== undefined) {
        const emailCheck = validateContactEmail(contactEmail);
        if (!emailCheck.valid) {
          return res.status(400).json({ message: 'Please provide a valid contact email' });
        }
        product.contactEmail = emailCheck.value;
      }

      if (isActive !== undefined) {
        const boolCheck = parseStrictBoolean(isActive);
        if (!boolCheck.valid) {
          return res.status(400).json({ message: 'isActive must be a boolean value' });
        }
        product.isActive = boolCheck.value;
      }

      if (price !== undefined) {
        const numericPrice = parseNonNegativePrice(price);
        if (numericPrice === null) {
          return res.status(400).json({ message: 'Price must be a valid non-negative number' });
        }
        product.price = numericPrice;
      }

      const existingImages = Array.isArray(product.images) ? product.images : [];
      const removeSet = parseRemovePublicIds(removePublicIds);
      const keptImages = existingImages.filter((img) => !removeSet.has(img.publicId));
      const removedPublicIds = existingImages
        .filter((img) => removeSet.has(img.publicId))
        .map((img) => img.publicId);

      const files = Array.isArray(req.files) ? req.files : [];
      validateImageFiles(files, keptImages.length);

      const uploadedImages =
        files.length > 0
          ? await uploadImagesFn(files, { existingCount: keptImages.length })
          : [];

      product.images = [...keptImages, ...uploadedImages];

      try {
        await product.save();
      } catch (error) {
        if (uploadedImages.length > 0) {
          await deleteImagesFn(
            uploadedImages.map((img) => img.publicId),
            { excludeProductId: product._id, ProductModel }
          );
        }
        throw error;
      }

      if (removedPublicIds.length > 0) {
        await deleteImagesFn(removedPublicIds, {
          excludeProductId: product._id,
          ProductModel,
        });
      }

      await product.populate('seller', 'name email college');

      res.json({ product });
    })
  );

  router.delete(
    '/:id',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const product = await ProductModel.findById(req.params.id);

      if (!product) {
        return res.status(404).json({ message: 'Product not found' });
      }

      if (product.seller.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'You can only delete your own listings' });
      }

      const publicIds = (product.images || []).map((img) => img.publicId).filter(Boolean);

      await product.deleteOne();

      if (publicIds.length > 0) {
        await deleteImagesFn(publicIds, {
          excludeProductId: product._id,
          ProductModel,
        });
      }

      res.json({ message: 'Product deleted' });
    })
  );

  return router;
}

export default createProductsRouter();
