import { useEffect, useId, useRef, useState } from 'react';

const DEFAULT_CONDITIONS = ['New', 'Like New', 'Good', 'Fair'];
const MAX_IMAGES = 5;
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSION_PATTERN = /\.(jpe?g|png|webp)$/i;

function fileKey(file) {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

export default function ProductForm({
  initialValues = {},
  onSubmit,
  submitLabel,
  submitting,
  error,
}) {
  const fileInputId = useId();
  const fileInputRef = useRef(null);

  const [form, setForm] = useState({
    title: initialValues.title || '',
    description: initialValues.description || '',
    price: initialValues.price ?? '',
    category: initialValues.category || '',
    condition: initialValues.condition || 'Good',
    contactEmail: initialValues.contactEmail || '',
  });

  const initialCloudinaryImages = Array.isArray(initialValues.images)
    ? initialValues.images.filter((img) => img && img.url && img.publicId)
    : [];

  const [removedPublicIds, setRemovedPublicIds] = useState([]);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [imageError, setImageError] = useState('');

  const selectedFilesRef = useRef([]);
  selectedFilesRef.current = selectedFiles;

  useEffect(function revokeObjectUrlsOnUnmount() {
    return () => {
      for (const item of selectedFilesRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const remainingExisting = initialCloudinaryImages.filter(
    (img) => !removedPublicIds.includes(img.publicId)
  );
  const activeImageCount = remainingExisting.length + selectedFiles.length;

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function handleFileChange(event) {
    const incoming = Array.from(event.target.files || []);
    event.target.value = '';

    if (incoming.length === 0) {
      return;
    }

    setImageError('');
    const existingKeys = new Set(selectedFiles.map((item) => item.key));
    const accepted = [];
    const errors = [];
    let availableSlots = MAX_IMAGES - (remainingExisting.length + selectedFiles.length);

    for (const file of incoming) {
      const mime = String(file.type || '').toLowerCase();
      const validMimeOrExt =
        (mime && ALLOWED_MIME_TYPES.has(mime)) ||
        (!mime && ALLOWED_EXTENSION_PATTERN.test(file.name));

      if (!validMimeOrExt || (mime && !ALLOWED_MIME_TYPES.has(mime))) {
        errors.push(`"${file.name}" is not a supported JPG, JPEG, PNG, or WEBP image.`);
        continue;
      }

      if (file.size === 0 || file.size > MAX_FILE_SIZE_BYTES) {
        errors.push(`"${file.name}" exceeds the 5 MB per-image size limit.`);
        continue;
      }

      const key = fileKey(file);
      if (existingKeys.has(key)) {
        errors.push(`"${file.name}" is already selected.`);
        continue;
      }

      if (availableSlots <= 0) {
        errors.push(`Maximum of ${MAX_IMAGES} images per listing reached.`);
        break;
      }

      existingKeys.add(key);
      availableSlots -= 1;
      accepted.push({
        key,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (accepted.length > 0) {
      setSelectedFiles((prev) => [...prev, ...accepted]);
    }

    if (errors.length > 0) {
      setImageError(errors[0]);
    }
  }

  function handleRemoveSelected(keyToRemove) {
    setImageError('');
    setSelectedFiles((prev) => {
      const target = prev.find((item) => item.key === keyToRemove);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((item) => item.key !== keyToRemove);
    });
  }

  function handleRemoveExisting(publicId) {
    setImageError('');
    setRemovedPublicIds((prev) => (prev.includes(publicId) ? prev : [...prev, publicId]));
  }

  function handleSubmit(event) {
    event.preventDefault();
    onSubmit({
      fields: form,
      newFiles: selectedFiles.map((item) => item.file),
      removedPublicIds,
    });
  }

  return (
    <form className="stack-form card form-card" onSubmit={handleSubmit}>
      {error && (
        <p className="status-message error" role="alert">
          {error}
        </p>
      )}
      <label>
        Title
        <input name="title" value={form.title} onChange={handleChange} required maxLength={120} />
      </label>
      <label>
        Description
        <textarea
          name="description"
          value={form.description}
          onChange={handleChange}
          required
          rows={5}
          maxLength={2000}
        />
      </label>
      <label>
        Price (₹)
        <input
          type="number"
          name="price"
          min="0"
          step="1"
          value={form.price}
          onChange={handleChange}
          required
        />
      </label>
      <label>
        Category
        <input
          name="category"
          value={form.category}
          onChange={handleChange}
          placeholder="Books, Electronics, Furniture..."
          required
        />
      </label>
      <label>
        Condition
        <select name="condition" value={form.condition} onChange={handleChange}>
          {DEFAULT_CONDITIONS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>

      <div className="image-uploader">
        <div className="image-uploader-header">
          <div>
            <span className="uploader-label">Product photos</span>
            <p className="field-hint">
              JPG, JPEG, PNG, or WEBP. Up to {MAX_IMAGES} images, max 5 MB each. First photo is the
              cover image.
            </p>
          </div>
          <span className="image-counter" aria-live="polite">
            {activeImageCount} / {MAX_IMAGES} selected
          </span>
        </div>

        <input
          ref={fileInputRef}
          id={fileInputId}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          multiple
          className="sr-only-file-input"
          onChange={handleFileChange}
          disabled={submitting || activeImageCount >= MAX_IMAGES}
        />

        <div className="upload-dropzone">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fileInputRef.current?.click()}
            disabled={submitting || activeImageCount >= MAX_IMAGES}
          >
            {activeImageCount >= MAX_IMAGES ? 'Maximum 5 photos reached' : 'Choose photos'}
          </button>
          <span className="muted small">
            {activeImageCount === 0
              ? 'Select 1 to 5 images from your device.'
              : `${MAX_IMAGES - activeImageCount} slot${MAX_IMAGES - activeImageCount === 1 ? '' : 's'} remaining.`}
          </span>
        </div>

        {imageError && (
          <p className="field-error" role="alert">
            {imageError}
          </p>
        )}

        {(remainingExisting.length > 0 || selectedFiles.length > 0) && (
          <div className="image-preview-grid">
            {remainingExisting.map((img, index) => (
              <div key={img.publicId} className="image-preview-item">
                <img src={img.url} alt={`Listing photo ${index + 1}`} />
                {index === 0 && <span className="preview-badge">Cover</span>}
                <button
                  type="button"
                  className="preview-remove-btn"
                  onClick={() => handleRemoveExisting(img.publicId)}
                  aria-label={`Remove listing photo ${index + 1}`}
                >
                  Remove
                </button>
              </div>
            ))}

            {selectedFiles.map((item, index) => {
              const isCover = remainingExisting.length === 0 && index === 0;
              return (
                <div key={item.key} className="image-preview-item">
                  <img src={item.previewUrl} alt={`Selected upload ${item.file.name}`} />
                  {isCover && <span className="preview-badge">Cover</span>}
                  <button
                    type="button"
                    className="preview-remove-btn"
                    onClick={() => handleRemoveSelected(item.key)}
                    aria-label={`Remove ${item.file.name}`}
                  >
                    Remove
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <label>
        Contact email
        <input
          type="email"
          name="contactEmail"
          value={form.contactEmail}
          onChange={handleChange}
          placeholder="Defaults to your account email if empty"
        />
      </label>
      <button type="submit" className="btn btn-primary" disabled={submitting}>
        {submitting ? 'Saving...' : submitLabel}
      </button>
    </form>
  );
}
