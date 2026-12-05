export const SAP_ID_PATTERN = /^(5900|5001)\d{4}$/;
export const COLLEGE_NAME = 'UPES';
export const STUDENT_EMAIL_DOMAIN = 'stu.upes.ac.in';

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
 * firstname.last4digits@stu.upes.ac.in
 * Returns '' when the name or SAP ID cannot produce a canonical address.
 * This pattern does not prove the student controls that inbox.
 */
export function generateStudentEmail(fullName, sapId) {
  const firstName = extractFirstName(fullName);
  const id = String(sapId ?? '').trim();

  if (!/^[a-z]+$/.test(firstName) || !isValidSapId(id)) {
    return '';
  }

  return `${firstName}.${id.slice(-4)}@${STUDENT_EMAIL_DOMAIN}`;
}

export function validateRegistrationPayload(body) {
  const source = body && typeof body === 'object' ? body : {};
  const errors = [];
  const name = normalizeFullName(source.name);
  const sapId = String(source.sapId ?? '').trim();
  const submittedEmail = String(source.email ?? '').trim().toLowerCase();
  const password = source.password;
  const confirmPassword = source.confirmPassword;

  if (source.role !== undefined || source.isAdmin !== undefined) {
    errors.push('Role cannot be set during registration');
  }

  if (!name) {
    errors.push('Full name is required');
  } else if (name.length > 80) {
    errors.push('Full name must be 80 characters or fewer');
  } else if (!/^[a-z]+$/.test(extractFirstName(name))) {
    errors.push('First name must use letters only');
  }

  if (!sapId) {
    errors.push('SAP ID is required');
  } else if (!isValidSapId(sapId)) {
    errors.push('SAP ID must be 8 digits starting with 5900 or 5001');
  }

  if (source.college !== COLLEGE_NAME) {
    errors.push('CampusMart registration is limited to UPES students');
  }

  const email = generateStudentEmail(name, sapId);
  const identityReady =
    Boolean(name) &&
    name.length <= 80 &&
    /^[a-z]+$/.test(extractFirstName(name)) &&
    isValidSapId(sapId);

  if (identityReady && submittedEmail !== email) {
    errors.push('Student email does not match the email generated from your name and SAP ID');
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
      email,
      password: typeof password === 'string' ? password : '',
    },
  };
}
