import mongoose from 'mongoose';

const CONDITIONS = ['New', 'Like New', 'Good', 'Fair'];
const MAX_IMAGES = 5;

const productImageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
    },
    publicId: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: 2000,
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      maxlength: 60,
    },
    condition: {
      type: String,
      enum: CONDITIONS,
      default: 'Good',
    },
    images: {
      type: [productImageSchema],
      default: [],
      validate: {
        validator(value) {
          return !Array.isArray(value) || value.length <= MAX_IMAGES;
        },
        message: `A listing can have at most ${MAX_IMAGES} images`,
      },
    },
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    contactEmail: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

productSchema.index({ title: 'text', description: 'text' });
productSchema.index({ category: 1, price: 1 });

export const Product = mongoose.model('Product', productSchema);
export { CONDITIONS as PRODUCT_CONDITIONS };
