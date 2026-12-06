import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COLLEGE_NAME,
  extractFirstName,
  GENERIC_IDENTITY_ERROR,
  isValidSapId,
  normalizeFullName,
  SAP_ID_PATTERN,
  validateRegistrationPayload,
} from './studentIdentity.js';

function basePayload(overrides = {}) {
  return {
    name: 'Anurag Chandra Dharkoti',
    sapId: '590016341',
    college: COLLEGE_NAME,
    email: 'anurag.16341@stu.upes.ac.in',
    password: 'secret1',
    confirmPassword: 'secret1',
    ...overrides,
  };
}

test('SAP ID pattern accepts only 9-digit 5900xxxxx and 500xxxxxx formats', () => {
  assert.equal(SAP_ID_PATTERN.source, '^(5900\\d{5}|500\\d{6})$');

  for (const valid of ['590016341', '500123456', '500987654', '590000000', '500000000']) {
    assert.equal(isValidSapId(valid), true, valid);
  }

  for (const invalid of [
    '59001234', // old 8-digit
    '50012345', // old 8-digit
    '5900123456', // 10-digit
    '5001234567', // 10-digit
    '590116341', // unsupported prefix
    '501123456', // unsupported prefix
    '600012345', // unsupported prefix
    '123456789',
    '59001234A',
    '5900123',
    '',
  ]) {
    assert.equal(isValidSapId(invalid), false, invalid);
  }
});

test('first name extraction and whitespace normalization are case-insensitive', () => {
  assert.equal(normalizeFullName('  ANURAG   Chandra  Dharkoti  '), 'ANURAG Chandra Dharkoti');
  assert.equal(normalizeFullName('   '), '');
  assert.equal(extractFirstName('ANURAG Dharkoti'), 'anurag');
  assert.equal(extractFirstName('Anurag Dharkoti'), 'anurag');
  assert.equal(extractFirstName('anurag Dharkoti'), 'anurag');
});

test('registration accepts valid 9-digit SAP IDs and case variations', () => {
  for (const sapId of ['590016341', '500123456', '500999888']) {
    const suffix = sapId.slice(-5);
    for (const [name, email] of [
      ['Anurag Chandra Dharkoti', `anurag.${suffix}@stu.upes.ac.in`],
      ['ANURAG Chandra Dharkoti', `anurag.${suffix}@stu.upes.ac.in`],
      ['anurag chandra dharkoti', `Anurag.${suffix}@STU.UPES.AC.IN`],
      ['  Anurag   Dharkoti ', `  ANURAG.${suffix}@stu.upes.ac.in  `],
    ]) {
      const result = validateRegistrationPayload(basePayload({ name, sapId, email }));
      assert.equal(result.ok, true, `${sapId} / ${name} / ${email}: ${result.errors.join('; ')}`);
      assert.equal(result.value.email, `anurag.${suffix}@stu.upes.ac.in`);
      assert.equal(result.value.college, 'UPES');
    }
  }
});

test('registration rejects invalid SAP IDs, mismatched identity, and bad domains with generic error', () => {
  const invalidIdentityCases = [
    basePayload({ sapId: '59001234', email: 'anurag.01234@stu.upes.ac.in' }), // 8-digit
    basePayload({ sapId: '50012345', email: 'anurag.12345@stu.upes.ac.in' }), // 8-digit
    basePayload({ sapId: '5900163410', email: 'anurag.63410@stu.upes.ac.in' }), // 10-digit
    basePayload({ sapId: '590116341', email: 'anurag.16341@stu.upes.ac.in' }), // bad prefix
    basePayload({ sapId: '501123456', email: 'anurag.23456@stu.upes.ac.in' }), // bad prefix
    basePayload({ email: 'anurag.16340@stu.upes.ac.in' }), // wrong last 5 SAP digits
    basePayload({ email: 'anurag.6341@stu.upes.ac.in' }), // old 4 digits
    basePayload({ email: 'rahul.16341@stu.upes.ac.in' }), // wrong first name
    basePayload({ email: 'anuragchandra.16341@stu.upes.ac.in' }), // full name instead of first
    basePayload({ email: 'anurag16341@stu.upes.ac.in' }), // missing separator
    basePayload({ email: 'anurag.16341@gmail.com' }), // gmail
    basePayload({ email: 'anurag.16341@upes.ac.in' }), // wrong UPES domain
    basePayload({ email: 'anurag.16341@fake-stu.upes.ac.in' }), // lookalike domain
    basePayload({ email: 'anurag.16341@stu.upes.ac.in.evil.com' }), // lookalike domain
    basePayload({ email: 'not-an-email' }), // invalid syntax
    basePayload({ email: 'anurag.16341@' }), // invalid syntax
    basePayload({ email: 'anurag 16341@stu.upes.ac.in' }), // whitespace in email
    basePayload({ college: 'Other College' }), // wrong college
    basePayload({ name: '12345 Dharkoti' }), // non-alpha first name
  ];

  for (const payload of invalidIdentityCases) {
    const result = validateRegistrationPayload(payload);
    assert.equal(result.ok, false, JSON.stringify(payload));
    assert.deepEqual(result.errors, [GENERIC_IDENTITY_ERROR]);
    assert.doesNotMatch(result.errors.join(' '), /last 5|first name must|5900|500|stu\.upes/i);
  }
});

test('registration rejects missing fields, password issues, and role escalation', () => {
  assert.equal(validateRegistrationPayload(basePayload({ name: '   ' })).ok, false);
  assert.equal(validateRegistrationPayload(basePayload({ sapId: '' })).ok, false);
  assert.equal(validateRegistrationPayload(basePayload({ email: '' })).ok, false);
  assert.equal(validateRegistrationPayload(basePayload({ password: '' })).ok, false);
  assert.equal(validateRegistrationPayload(basePayload({ password: '12345', confirmPassword: '12345' })).ok, false);
  assert.equal(validateRegistrationPayload(basePayload({ confirmPassword: 'other' })).ok, false);
  assert.equal(validateRegistrationPayload(basePayload({ role: 'admin' })).ok, false);
  assert.equal(validateRegistrationPayload(basePayload({ isAdmin: true })).ok, false);
});
