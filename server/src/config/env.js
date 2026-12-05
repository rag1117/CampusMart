import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const configDir = path.dirname(fileURLToPath(import.meta.url));

/** Always load server/.env, independent of the process working directory. */
export const envFilePath = path.resolve(configDir, '../../.env');

// An empty inherited variable would otherwise shadow the file value.
if (!process.env.JWT_SECRET || !String(process.env.JWT_SECRET).trim()) {
  delete process.env.JWT_SECRET;
}

dotenv.config({ path: envFilePath });

/**
 * Fail during startup when signing tokens would be impossible.
 * The detailed message is for server logs only.
 */
export function assertAuthConfig() {
  const secret = process.env.JWT_SECRET;

  if (!secret || !String(secret).trim()) {
    console.error(
      'JWT_SECRET is not configured. Add JWT_SECRET to server/.env before starting the API.'
    );
    const error = new Error('JWT_SECRET is not configured');
    error.statusCode = 500;
    throw error;
  }
}
