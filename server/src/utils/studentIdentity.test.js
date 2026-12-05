import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COLLEGE_NAME,
  extractFirstName,
  generateStudentEmail,
  isValidSapId,
  normalizeFullName,
  SAP_ID_PATTERN,
  validateRegistrationPayload,
} from '../../../shared/studentIdentity.js';

test('SAP ID pattern accepts only 5900xxxx and 5001xxxx', () => {
  assert.equal(SAP_ID_PATTERN.source, '^(5900|5001)\\d{4}$');
  assert.equal(isValidSapId('59001234'), true);
  assert.equal(isValidSapId('50012345'), true);
  for (const value of ['12345678', '5900123', '590012345', '5900ABCD', '50001234', '60001234', '']) {
    assert.equal(isValidSapId(value), false, value);
  }
});

test('first name is case-insensitive and whitespace is normalized', () => {
  assert.equal(normalizeFullName('  ANURAG   Dharkoti  '), 'ANURAG Dharkoti');
  assert.equal(normalizeFullName('   '), '');
  for (const name of ['ANURAG Dharkoti', 'Anurag Dharkoti', 'anurag Dharkoti']) {
    assert.equal(extractFirstName(name), 'anurag');
    assert.equal(generateStudentEmail(name, '59001234'), 'anurag.1234@stu.upes.ac.in');
  }
  assert.equal(generateStudentEmail('ADITI Purohit', '59001234'), 'aditi.1234@stu.upes.ac.in');
  assert.equal(generateStudentEmail('Anurag Dharkoti', '50012345'), 'anurag.2345@stu.upes.ac.in');
});

test('registration payload rejects unsafe or incomplete input', () => {
  const valid = {
    name: ' Anurag   Dharkoti ',
    sapId: '59001234',
    college: COLLEGE_NAME,
    email: 'anurag.1234@stu.upes.ac.in',
    password: 'secret1',
    confirmPassword: 'secret1',
    role: undefined,
  };

  const accepted = validateRegistrationPayload(valid);
  assert.equal(accepted.ok, true);
  assert.equal(accepted.value.name, 'Anurag Dharkoti');
  assert.equal(accepted.value.college, 'UPES');
  assert.equal(accepted.value.email, 'anurag.1234@stu.upes.ac.in');

  assert.equal(validateRegistrationPayload({ ...valid, name: '   ' }).ok, false);
  assert.equal(validateRegistrationPayload({ ...valid, sapId: '12345678' }).ok, false);
  assert.equal(validateRegistrationPayload({ ...valid, college: 'Other College' }).ok, false);
  assert.equal(validateRegistrationPayload({ ...valid, email: 'person@evil.test' }).ok, false);
  assert.equal(
    validateRegistrationPayload({ ...valid, password: 'secret1', confirmPassword: 'other' }).ok,
    false
  );
  assert.equal(validateRegistrationPayload({ ...valid, password: '' }).ok, false);
  assert.equal(validateRegistrationPayload({ ...valid, role: 'admin' }).ok, false);
});
