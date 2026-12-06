import { Link } from 'react-router-dom';
import { getPrimaryProductImage, getProductImages } from '../utils/productImages.js';

function formatPrice(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function ProductCard({ product }) {
  const imageSrc = getPrimaryProductImage(product);
  const imageCount = getProductImages(product).length;

  return (
    <article className="product-card">
      <Link to={`/products/${product._id}`} className="product-card-link">
        <div className="product-card-image-wrap">
          <img src={imageSrc} alt={product.title || 'Listing photo'} loading="lazy" />
          {imageCount > 1 && <span className="image-count-badge">{imageCount} photos</span>}
        </div>
        <div className="product-card-body">
          <h3>{product.title}</h3>
          <p className="product-price">{formatPrice(product.price)}</p>
          <p className="product-meta">
            {product.category} · {product.condition}
          </p>
        </div>
      </Link>
    </article>
  );
}
