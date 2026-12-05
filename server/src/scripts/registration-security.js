/**
 * Live registration, JWT, and marketplace checks.
 * Usage (server already listening): node src/scripts/registration-security.js
 */
import '../config/env.js';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { connectDatabase } from '../config/db.js';
import { User } from '../models/User.js';
import { Product } from '../models/Product.js';
import { getJwtSecret } from '../utils/token.js';
import { generateStudentEmail } from '../../../shared/studentIdentity.js';

const base = process.env.API_BASE || 'http://localhost:5001/api';

const accounts = {
  primary: { name: 'Anurag Security', sapId: '59009101', password: 'secret1' },
  secondPrefix: { name: 'Anurag Security', sapId: '50019102', password: 'secret1' },
  upper: { name: 'ANURAG Security', sapId: '59009111', password: 'secret1' },
  title: { name: 'Anurag Security', sapId: '59009122', password: 'secret1' },
  lower: { name: 'anurag Security', sapId: '50019133', password: 'secret1' },
  duplicateBase: { name: 'Anurag Duplicate', sapId: '59009144', password: 'secret1' },
  duplicateEmail: { name: 'Anurag Duplicate', sapId: '50019144', password: 'secret1' },
  spaced: { name: '  Anurag    Spaced  ', sapId: '59009155', password: 'secret1' },
  otherUser: { name: 'Priya Security', sapId: '50019166', password: 'secret1' },
};

const sapIds = Object.values(accounts).map((account) => account.sapId);

function payload(account, overrides = {}) {
  const name = overrides.name ?? account.name;
  const sapId = overrides.sapId ?? account.sapId;
  const email = overrides.email ?? generateStudentEmail(name, sapId);
  return {
    name,
    sapId,
    college: overrides.college ?? 'UPES',
    email,
    password: overrides.password === undefined ? account.password : overrides.password,
    confirmPassword:
      overrides.confirmPassword === undefined
        ? overrides.password === undefined
          ? account.password
          : overrides.password
        : overrides.confirmPassword,
    ...overrides.extra,
  };
}

async function request(path, options = {}) {
  const { headers: extraHeaders = {}, ...rest } = options;
  const response = await fetch(`${base}${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}

async function cleanupUsers() {
  const users = await User.find({ sapId: { $in: sapIds } });
  const ids = users.map((user) => user._id);
  if (ids.length > 0) {
    await Product.deleteMany({ seller: { $in: ids } });
    await User.deleteMany({ _id: { $in: ids } });
  }
}

async function run() {
  const results = [];

  function record(name, passed, detail = '') {
    results.push({ name, passed });
    console.log(`${passed ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  }

  await connectDatabase();
  await cleanupUsers();

  const health = await request('/health');
  record('GET /health', health.ok && health.data.status === 'ok', health.data.message || '');

  const created = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload(accounts.primary)),
  });
  record(
    'register SAP 5900',
    created.status === 201 &&
      created.data.user?.email === 'anurag.9101@stu.upes.ac.in' &&
      created.data.user?.college === 'UPES' &&
      !created.data.user?.password &&
      Boolean(created.data.token),
    created.data.message || created.data.user?.email || `status ${created.status}`
  );

  const created5001 = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload(accounts.secondPrefix)),
  });
  record(
    'register SAP 5001',
    created5001.status === 201 && created5001.data.user?.email === 'anurag.9102@stu.upes.ac.in',
    created5001.data.message || ''
  );

  for (const [label, account, expected] of [
    ['name ANURAG', accounts.upper, 'anurag.9111@stu.upes.ac.in'],
    ['name Anurag', accounts.title, 'anurag.9122@stu.upes.ac.in'],
    ['name anurag', accounts.lower, 'anurag.9133@stu.upes.ac.in'],
  ]) {
    const response = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload(account)),
    });
    record(
      `email prefix ${label}`,
      response.status === 201 && response.data.user?.email === expected,
      response.data.user?.email || response.data.message || ''
    );
  }

  const spaced = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload(accounts.spaced)),
  });
  record(
    'normalize full name whitespace',
    spaced.status === 201 &&
      spaced.data.user?.name === 'Anurag Spaced' &&
      spaced.data.user?.email === 'anurag.9155@stu.upes.ac.in',
    spaced.data.message || spaced.data.user?.name || ''
  );

  const invalidSaps = ['12345678', '5900123', '590012345', '5900ABCD', '50001234', '60001234'];
  let invalidRejected = true;
  const invalidDetails = [];
  for (const sapId of invalidSaps) {
    const response = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(
        payload(accounts.primary, {
          sapId,
          email: 'anurag.0000@stu.upes.ac.in',
        })
      ),
    });
    if (response.status !== 400) {
      invalidRejected = false;
      invalidDetails.push(`${sapId}:${response.status}`);
    }
  }
  record('reject invalid SAP IDs', invalidRejected, invalidDetails.join(', '));

  const missingName = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload(accounts.primary, { name: '   ', sapId: '59009177' })),
  });
  record('reject missing name', missingName.status === 400, missingName.data.message || '');

  const missingSap = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload(accounts.primary, { sapId: '', email: '' })),
  });
  record('reject missing SAP ID', missingSap.status === 400, missingSap.data.message || '');

  const otherCollege = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload(accounts.primary, { sapId: '59009188', college: 'Other College' })),
  });
  record(
    'reject non-UPES college',
    otherCollege.status === 400 && /UPES/.test(otherCollege.data.message || ''),
    otherCollege.data.message || ''
  );

  const tampered = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(
      payload(accounts.primary, { sapId: '59009199', email: 'attacker@evil.test' })
    ),
  });
  record('reject altered email', tampered.status === 400, tampered.data.message || '');

  const duplicateBase = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload(accounts.duplicateBase)),
  });
  const duplicateSap = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload(accounts.duplicateBase, { name: 'Aditi Duplicate' })),
  });
  record(
    'reject duplicate SAP ID',
    duplicateBase.status === 201 && duplicateSap.status === 409,
    duplicateSap.data.message || ''
  );

  const duplicateEmail = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload(accounts.duplicateEmail)),
  });
  record(
    'reject duplicate email',
    duplicateEmail.status === 409 && /email/i.test(duplicateEmail.data.message || ''),
    duplicateEmail.data.message || ''
  );

  const mismatch = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(
      payload(accounts.primary, { sapId: '59009170', confirmPassword: 'different' })
    ),
  });
  record('reject password mismatch', mismatch.status === 400, mismatch.data.message || '');

  const emptyPassword = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(
      payload(accounts.primary, { sapId: '59009171', password: '', confirmPassword: '' })
    ),
  });
  record('reject empty password', emptyPassword.status === 400, emptyPassword.data.message || '');

  const privileged = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      ...payload(accounts.primary, { sapId: '59009172' }),
      role: 'admin',
    }),
  });
  record('reject privileged role', privileged.status === 400, privileged.data.message || '');

  const stored = await User.findOne({ sapId: accounts.primary.sapId }).select('+password');
  const hashOk =
    Boolean(stored) &&
    stored.password !== accounts.primary.password &&
    stored.password.startsWith('$2') &&
    (await stored.comparePassword(accounts.primary.password));
  record('password stored as bcrypt hash', hashOk);
  record(
    'stored email and college are canonical',
    stored?.email === 'anurag.9101@stu.upes.ac.in' && stored?.college === 'UPES'
  );

  const login = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'anurag.9101@stu.upes.ac.in',
      password: accounts.primary.password,
    }),
  });
  record('login success', login.ok && Boolean(login.data.token), login.data.message || '');

  const badPassword = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'anurag.9101@stu.upes.ac.in',
      password: 'wrong-password',
    }),
  });
  record('reject incorrect password', badPassword.status === 401, badPassword.data.message || '');

  const token = login.data.token || '';
  const me = await request('/auth/me', { headers: { Authorization: `Bearer ${token}` } });
  record(
    'protected /auth/me',
    me.ok && me.data.user?.sapId === accounts.primary.sapId && !me.data.user?.password,
    me.data.message || ''
  );

  const invalidToken = await request('/auth/me', {
    headers: { Authorization: 'Bearer not-a-jwt' },
  });
  record('reject invalid JWT', invalidToken.status === 401, invalidToken.data.message || '');

  const expired = stored
    ? jwt.sign(
        { userId: stored._id.toString(), exp: Math.floor(Date.now() / 1000) - 60 },
        getJwtSecret()
      )
    : 'missing-user';
  const expiredResult = await request('/auth/me', {
    headers: { Authorization: `Bearer ${expired}` },
  });
  record(
    'reject expired JWT',
    expiredResult.status === 401 && /expired/i.test(expiredResult.data.message || ''),
    expiredResult.data.message || ''
  );

  const products = await request('/products');
  record('browse products', products.ok && Array.isArray(products.data.products));

  const createdProduct = await request('/products', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      title: 'Security Check Textbook',
      description: 'Temporary listing created by registration-security.js',
      price: 25,
      category: 'Books',
    }),
  });
  const productId = createdProduct.data.product?._id;
  record('create listing', createdProduct.status === 201 && Boolean(productId), createdProduct.data.message || '');

  const detail = productId ? await request(`/products/${productId}`) : { ok: false, data: {} };
  record('open product details', detail.ok && detail.data.product?._id === productId);

  const edited = productId
    ? await request(`/products/${productId}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ title: 'Security Check Textbook Revised' }),
      })
    : { ok: false, data: {} };
  record(
    'edit own listing',
    edited.ok && edited.data.product?.title === 'Security Check Textbook Revised',
    edited.data.message || ''
  );

  const other = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload(accounts.otherUser)),
  });
  const forbidden = productId
    ? await request(`/products/${productId}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${other.data.token || ''}` },
        body: JSON.stringify({ title: 'Hijacked listing' }),
      })
    : { status: 0, data: {} };
  record(
    'prevent unauthorized listing modification',
    forbidden.status === 403,
    forbidden.data.message || ''
  );

  const anonymous = productId
    ? await request(`/products/${productId}`, { method: 'DELETE' })
    : { status: 0 };
  record('delete listing requires auth', anonymous.status === 401);

  const removed = productId
    ? await request(`/products/${productId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
    : { ok: false, data: {} };
  record('delete own listing', removed.ok, removed.data.message || '');

  await cleanupUsers();
  const leftover = await User.countDocuments({ sapId: { $in: sapIds } });
  record('remove temporary test users', leftover === 0);

  const responseText = JSON.stringify(created.data);
  record(
    'registration response hides secrets',
    Boolean(created.data.user) &&
      !Object.prototype.hasOwnProperty.call(created.data.user, 'password') &&
      !responseText.includes('JWT_SECRET') &&
      !/mongodb(\+srv)?:\/\//i.test(responseText)
  );

  const failed = results.filter((item) => !item.passed).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  await mongoose.connection.close();
  process.exit(failed > 0 ? 1 : 0);
}

run().catch(async (error) => {
  console.error('Security check error:', error.message);
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close().catch(() => {});
  }
  process.exit(1);
});
