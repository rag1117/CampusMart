import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../api/client.js';
import LoadingMessage from '../components/LoadingMessage.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import { FALLBACK_PRODUCT_IMAGE, getProductImages } from '../utils/productImages.js';

function formatPrice(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function ProductDetail() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(
    function fetchProduct() {
      let cancelled = false;

      async function load() {
        setLoading(true);
        setError('');
        setActiveIndex(0);

        try {
          const data = await apiRequest(`/products/${id}`);
          if (!cancelled) {
            setProduct(data.product);
          }
        } catch (err) {
          if (!cancelled) {
            setError(err.message || 'Product not found');
          }
        } finally {
          if (!cancelled) {
            setLoading(false);
          }
        }
      }

      load();

      return function cleanup() {
        cancelled = true;
      };
    },
    [id]
  );

  if (loading) {
    return (
      <div className="container page-padding">
        <LoadingMessage />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="container page-padding">
        <ErrorMessage message={error || 'Product not found'} />
        <Link to="/products" className="btn btn-secondary">
          Back to browse
        </Link>
      </div>
    );
  }

  const images = getProductImages(product);
  const displayImages = images.length > 0 ? images : [{ url: FALLBACK_PRODUCT_IMAGE, publicId: 'fallback' }];
  const safeIndex = activeIndex < displayImages.length ? activeIndex : 0;
  const activeImage = displayImages[safeIndex];
  const hasMultiple = displayImages.length > 1;
  const seller = product.seller;
  const contact = product.contactEmail || seller?.email || '';

  function handlePrev() {
    setActiveIndex((prev) => (prev === 0 ? displayImages.length - 1 : prev - 1));
  }

  function handleNext() {
    setActiveIndex((prev) => (prev === displayImages.length - 1 ? 0 : prev + 1));
  }

  return (
    <div className="container page-padding product-detail">
      <Link to="/products" className="back-link">
        ← Back to listings
      </Link>
      <div className="detail-grid">
        <div className="detail-gallery">
          <div className="detail-image">
            <img
              src={activeImage.url}
              alt={`${product.title} — photo ${safeIndex + 1} of ${displayImages.length}`}
            />
            {hasMultiple && (
              <>
                <button
                  type="button"
                  className="gallery-nav gallery-prev"
                  onClick={handlePrev}
                  aria-label="Previous photo"
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="gallery-nav gallery-next"
                  onClick={handleNext}
                  aria-label="Next photo"
                >
                  ›
                </button>
                <span className="gallery-counter">
                  {safeIndex + 1} / {displayImages.length}
                </span>
              </>
            )}
          </div>
          {hasMultiple && (
            <div className="gallery-thumbs" role="list" aria-label="Product photos">
              {displayImages.map((img, index) => (
                <button
                  key={img.publicId || `${img.url}-${index}`}
                  type="button"
                  className={`gallery-thumb${index === safeIndex ? ' active' : ''}`}
                  onClick={() => setActiveIndex(index)}
                  aria-label={`View photo ${index + 1}`}
                  aria-current={index === safeIndex ? 'true' : undefined}
                >
                  <img src={img.url} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="detail-info card">
          <h1>{product.title}</h1>
          <p className="product-price large">{formatPrice(product.price)}</p>
          <ul className="detail-meta">
            <li>
              <strong>Category:</strong> {product.category}
            </li>
            <li>
              <strong>Condition:</strong> {product.condition}
            </li>
            <li>
              <strong>Seller:</strong> {seller?.name || 'Student'}
              {seller?.college ? ` (${seller.college})` : ''}
            </li>
          </ul>
          <h2>Description</h2>
          <p className="description">{product.description}</p>
          <div className="contact-box">
            <h3>Contact seller</h3>
            {contact ? (
              <a href={`mailto:${contact}`} className="btn btn-primary">
                Email {contact}
              </a>
            ) : (
              <p className="muted">No contact email provided.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
