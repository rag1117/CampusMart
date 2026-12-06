export const SAP_ID_PATTERN = /^(5900\d{5}|500\d{6})$/;
export const COLLEGE_NAME = 'UPES';
export const STUDENT_EMAIL_DOMAIN = 'stu.upes.ac.in';
export const GENERIC_IDENTITY_ERROR =
  'Unable to verify UPES student details. Please check your name, SAP ID, and university email.';

const BASIC_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LOCAL_IDENTITY_PATTERN = /^([a-z]+)\.(\d{5})$/;

export function normalizeFullName(name) {
  return String(name ?? '')
    .trim()
    .replace(/\s+/g, ' ');
}

export function extractFirstName(fullName) {
  const normalized = normalizeFullName(fullName);
  if (!normalized) {
    return '';
  }
  return normalized.split(' ')[0].toLowerCase();
}

export function isValidSapId(sapId) {
  return SAP_ID_PATTERN.test(String(sapId ?? '').trim());
}

/**
 * Validates that the submitted first name, last 5 SAP ID digits, and domain
 * match the submitted UPES student email.
 * This consistency check does not verify inbox ownership.
 */
function matchesStudentIdentity({ name, sapId, college, submittedEmail }) {
  if (college !== COLLEGE_NAME) {
    return false;
  }

  if (!name || name.length > 80) {
    return false;
  }

  const firstName = extractFirstName(name);
  if (!/^[a-z]+$/.test(firstName)) {
    return false;
  }

  if (!isValidSapId(sapId)) {
    return false;
  }

  if (!BASIC_EMAIL_PATTERN.test(submittedEmail)) {
    return false;
  }

  const parts = submittedEmail.split('@');
  if (parts.length !== 2) {
    return false;
  }

  const [localPart, domainPart] = parts;
  if (domainPart !== STUDENT_EMAIL_DOMAIN) {
    return false;
  }

  const localMatch = LOCAL_IDENTITY_PATTERN.exec(localPart);
  if (!localMatch) {
    return false;
  }

  const [, emailFirstName, emailDigits] = localMatch;
  return emailFirstName === firstName && emailDigits === sapId.slice(-5);
}

export function validateRegistrationPayload(body) {
  const source = body && typeof body === 'object' ? body : {};
  const errors = [];
  const name = normalizeFullName(source.name);
  const sapId = String(source.sapId ?? '').trim();
  const submittedEmail = String(source.email ?? '').trim().toLowerCase();
  const college = typeof source.college === 'string' ? source.college.trim() : source.college;
  const password = source.password;
  const confirmPassword = source.confirmPassword;

  if (source.role !== undefined || source.isAdmin !== undefined) {
    errors.push('Role cannot be set during registration');
  }

  if (!name || !sapId || !submittedEmail) {
    errors.push('Full name, SAP ID, and student email are required');
  } else if (!matchesStudentIdentity({ name, sapId, college, submittedEmail })) {
    errors.push(GENERIC_IDENTITY_ERROR);
  }

  if (typeof password !== 'string' || password.length === 0) {
    errors.push('Password is required');
  } else if (password.length < 6) {
    errors.push('Password must be at least 6 characters');
  }

  if (password !== confirmPassword) {
    errors.push('Passwords do not match');
  }

  return {
    ok: errors.length === 0,
    errors,
    value: {
      name,
      sapId,
      college: COLLEGE_NAME,
      email: submittedEmail,
      password: typeof password === 'string' ? password : '',
    },
  };
}
