/**
 * Central Express error handler — keeps route handlers readable with try/catch + next(err).
 */
export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  console.error(err);

  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ message: messages.join(', ') });
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0];

    if (field === 'sapId') {
      return res.status(409).json({ message: 'SAP ID already registered' });
    }

    if (field === 'email') {
      return res.status(409).json({ message: 'Email already registered' });
    }

    return res.status(409).json({ message: 'Duplicate value' });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid id format' });
  }

  const status = err.statusCode || 500;
  let message = err.message || 'Internal server error';

  if (/JWT_SECRET|CLOUDINARY_|cloudinary:\/\/|mongodb(\+srv)?:\/\//i.test(message)) {
    message = 'Server configuration error';
  }

  res.status(status).json({ message });
}
