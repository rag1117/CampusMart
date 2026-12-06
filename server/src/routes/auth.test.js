import assert from 'node:assert/strict';
import { once } from 'node:events';
import bcrypt from 'bcryptjs';
import express from 'express';
import test from 'node:test';
import '../config/env.js';
import { createAuthRouter } from './auth.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { GENERIC_IDENTITY_ERROR } from '../utils/studentIdentity.js';
import { verifyToken } from '../utils/token.js';

function createInMemoryUserStore() {
  let seq = 1;
  const users = [];

  function attachMethods(record) {
    return {
      ...record,
      async comparePassword(candidate) {
        return bcrypt.compare(candidate, record.password);
      },
    };
  }

  return {
    users,
    findOne(query) {
      const match = users.find((u) => {
        if (query.sapId !== undefined && u.sapId !== query.sapId) return false;
        if (query.email !== undefined && u.email !== query.email) return false;
        return true;
      });
      const result = match ? attachMethods(match) : null;
      return {
        select() {
          return Promise.resolve(result);
        },
        then(resolve, reject) {
          return Promise.resolve(result).then(resolve, reject);
        },
      };
    },
    async create(data) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(data.password, salt);
      const record = {
        _id: `507f1f77bcf86cd79943901${seq++}`,
        name: data.name,
        sapId: data.sapId,
        college: data.college,
        email: data.email.toLowerCase(),
        password: hashedPassword,
      };
      users.push(record);
      return attachMethods(record);
    },
  };
}

test('auth API enforces backend registration validation, duplicate checks, bcrypt, and JWT', async () => {
  const UserModel = createInMemoryUserStore();
  const app = express();
  app.use(express.json());
  app.use('/api/auth', createAuthRouter({ UserModel }));
  app.use(errorHandler);

  const server = app.listen(0, '127.0.0.1');

  try {
    await once(server, 'listening');
    const baseUrl = `http://127.0.0.1:${server.address().port}/api/auth`;
    const validRes = await fetch(`${baseUrl}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '  Anurag   Chandra Dharkoti ',
        sapId: '590016341',
        college: 'UPES',
        email: 'Anurag.16341@STU.UPES.AC.IN',
        password: 'password123',
        confirmPassword: 'password123',
      }),
    });
    assert.equal(validRes.status, 201);
    const validData = await validRes.json();
    assert.equal(validData.user.email, 'anurag.16341@stu.upes.ac.in');
    assert.equal(validData.user.name, 'Anurag Chandra Dharkoti');
    assert.equal(validData.user.password, undefined);
    assert.equal(verifyToken(validData.token).userId, validData.user.id);
    assert.ok(UserModel.users[0].password.startsWith('$2'));

    // Tampered API request with mismatched email cannot bypass backend validation
    const tamperedRes = await fetch(`${baseUrl}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Rahul Verma',
        sapId: '500123456',
        college: 'UPES',
        email: 'rahul.99999@stu.upes.ac.in',
        password: 'password123',
        confirmPassword: 'password123',
      }),
    });
    assert.equal(tamperedRes.status, 400);
    const tamperedData = await tamperedRes.json();
    assert.equal(tamperedData.message, GENERIC_IDENTITY_ERROR);

    // Duplicate SAP ID returns 409
    const dupSapRes = await fetch(`${baseUrl}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Aditi Sharma',
        sapId: '590016341',
        college: 'UPES',
        email: 'aditi.16341@stu.upes.ac.in',
        password: 'password123',
        confirmPassword: 'password123',
      }),
    });
    assert.equal(dupSapRes.status, 409);

    // Duplicate email returns 409
    const dupEmailRes = await fetch(`${baseUrl}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Anurag Other',
        sapId: '500116341',
        college: 'UPES',
        email: 'anurag.16341@stu.upes.ac.in',
        password: 'password123',
        confirmPassword: 'password123',
      }),
    });
    assert.equal(dupEmailRes.status, 409);

    // Login works with stored bcrypt hash
    const loginRes = await fetch(`${baseUrl}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'anurag.16341@stu.upes.ac.in',
        password: 'password123',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginData = await loginRes.json();
    assert.ok(loginData.token);
  } finally {
    if (server.listening) {
      await new Promise((resolve) => server.close(resolve));
    }
  }
});
