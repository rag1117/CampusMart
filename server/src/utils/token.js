import jwt from 'jsonwebtoken';

const TOKEN_EXPIRES_IN = '7d';

/**
 * Reads the configured signing secret. Never returns a fallback secret.
 * The thrown message is safe to send to clients; the console line is server-only.
 */
export function getJwtSecret() {
  const secret = process.env.JWT_SECRET;

  if (!secret || !String(secret).trim()) {
    console.error(
      'JWT_SECRET is not configured. Add JWT_SECRET to server/.env before starting the API.'
    );
    const error = new Error('Server auth configuration error');
    error.statusCode = 500;
    throw error;
  }

  return secret;
}

export function createToken(userId) {
  return jwt.sign({ userId: String(userId) }, getJwtSecret(), { expiresIn: TOKEN_EXPIRES_IN });
}

export function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}
