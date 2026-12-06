import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client.js';
import ProtectedRoute from '../components/ProtectedRoute.jsx';
import ProductForm from '../components/ProductForm.jsx';

function CreateProductPage() {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit({ fields, newFiles }) {
    setError('');

    if (!fields.title.trim() || !fields.description.trim() || !fields.category.trim()) {
      setError('Please fill in title, description, and category');
      return;
    }

    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('title', fields.title.trim());
      formData.append('description', fields.description.trim());
      formData.append('price', String(Number(fields.price)));
      formData.append('category', fields.category.trim());
      formData.append('condition', fields.condition);
      formData.append('contactEmail', fields.contactEmail.trim());

      for (const file of newFiles) {
        formData.append('images', file);
      }

      const data = await apiRequest('/products', {
        method: 'POST',
        body: formData,
      });
      navigate(`/products/${data.product._id}`);
    } catch (err) {
      setError(err.message || 'Could not create listing');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container page-padding narrow">
      <header className="page-header">
        <h1>Sell an item</h1>
        <p className="muted">List something for fellow students on campus.</p>
      </header>
      <ProductForm
        onSubmit={handleSubmit}
        submitLabel="Publish listing"
        submitting={submitting}
        error={error}
      />
    </div>
  );
}

export default function CreateProduct() {
  return (
    <ProtectedRoute>
      <CreateProductPage />
    </ProtectedRoute>
  );
}
