import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function runModule(source, env = process.env) {
  return spawnSync(process.execPath, ['--input-type=module', '-e', source], {
    cwd: serverRoot,
    env,
    encoding: 'utf8',
  });
}

test('missing JWT_SECRET fails at startup and is not returned as a client secret', () => {
  const result = runModule(
    `
      process.env.JWT_SECRET = '';
      const { assertAuthConfig } = await import('./src/config/env.js');
      const { getJwtSecret } = await import('./src/utils/token.js');
      delete process.env.JWT_SECRET;
      let startup = '';
      try { assertAuthConfig(); } catch (error) { startup = error.message; }
      let requestMessage = '';
      try { getJwtSecret(); } catch (error) { requestMessage = error.message; }
      if (startup !== 'JWT_SECRET is not configured') process.exit(2);
      if (requestMessage !== 'Server auth configuration error') process.exit(3);
      if (requestMessage.includes('JWT_SECRET')) process.exit(4);
      console.log('ok');
    `,
    { ...process.env, JWT_SECRET: '' }
  );

  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /ok/);
  assert.doesNotMatch(result.stdout, /JWT_SECRET=/);
});

test('the configured secret signs and verifies without being printed', () => {
  const result = runModule(`
    await import('./src/config/env.js');
    const { createToken, verifyToken, getJwtSecret } = await import('./src/utils/token.js');
    const secret = getJwtSecret();
    if (typeof secret !== 'string' || secret.trim().length < 32) process.exit(2);
    const token = createToken('507f1f77bcf86cd799439011');
    const decoded = verifyToken(token);
    if (decoded.userId !== '507f1f77bcf86cd799439011') process.exit(3);
    if (token.includes(secret)) process.exit(4);
    console.log('ok');
  `);

  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /ok/);
  assert.doesNotMatch(result.stdout, /[a-f0-9]{32,}/i);
});
