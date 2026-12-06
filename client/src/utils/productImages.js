export const FALLBACK_PRODUCT_IMAGE =
  'https://images.unsplash.com/photo-1556745753-b290d2f040cb?w=800&auto=format&fit=crop';

/**
 * Returns the product's uploaded Cloudinary images.
 */
export function getProductImages(product) {
  if (!Array.isArray(product?.images)) {
    return [];
  }
  return product.images.filter((img) => img && img.url);
}

export function getPrimaryProductImage(product) {
  const images = getProductImages(product);
  return images[0]?.url || FALLBACK_PRODUCT_IMAGE;
}
