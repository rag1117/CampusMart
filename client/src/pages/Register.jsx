import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import {
  COLLEGE_NAME,
  extractFirstName,
  generateStudentEmail,
  isValidSapId,
  normalizeFullName,
} from '../../../shared/studentIdentity.js';

const EMPTY_TOUCHED = {
  name: false,
  sapId: false,
  password: false,
  confirmPassword: false,
};

function fieldErrors(form) {
  const name = normalizeFullName(form.name);
  const sapId = form.sapId.trim();
  const errors = {};

  if (!name) {
    errors.name = 'Full name is required';
  } else if (!/^[a-z]+$/.test(extractFirstName(name))) {
    errors.name = 'First name must use letters only';
  }

  if (!sapId) {
    errors.sapId = 'SAP ID is required';
  } else if (!isValidSapId(sapId)) {
    errors.sapId = 'Enter an 8-digit SAP ID starting with 5900 or 5001';
  }

  if (!form.password) {
    errors.password = 'Password is required';
  } else if (form.password.length < 6) {
    errors.password = 'Password must be at least 6 characters';
  }

  if (!form.confirmPassword) {
    errors.confirmPassword = 'Confirm your password';
  } else if (form.password !== form.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match';
  }

  return errors;
}

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    sapId: '',
    password: '',
    confirmPassword: '',
  });
  const [touched, setTouched] = useState(EMPTY_TOUCHED);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const normalizedName = normalizeFullName(form.name);
  const sapId = form.sapId.trim();
  const email = generateStudentEmail(form.name, sapId);
  const errors = fieldErrors(form);
  const canSubmit = Object.keys(errors).length === 0 && Boolean(email) && !submitting;

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setTouched((prev) => ({ ...prev, [name]: true }));
  }

  function showError(field) {
    return (touched[field] || submitAttempted) && errors[field] ? errors[field] : '';
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitAttempted(true);
    setError('');

    if (submitting || Object.keys(errors).length > 0 || !email) {
      return;
    }

    setSubmitting(true);

    try {
      await register({
        name: normalizedName,
        sapId,
        college: COLLEGE_NAME,
        email,
        password: form.password,
        confirmPassword: form.confirmPassword,
      });
      navigate('/products', { replace: true });
    } catch (err) {
      setError(err.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container page-padding auth-page">
      <div className="auth-card card">
        <h1>Sign up</h1>
        <p className="muted">
          CampusMart is only for UPES students. Your student email is generated from your first
          name and SAP ID. Generating that address does not verify you control the inbox.
        </p>
        <ErrorMessage message={error} />
        <form onSubmit={handleSubmit} className="stack-form" noValidate>
          <label>
            Full name
            <input
              name="name"
              value={form.name}
              onChange={handleChange}
              autoComplete="name"
              required
            />
            {showError('name') && <span className="field-error">{showError('name')}</span>}
          </label>
          <label>
            SAP ID
            <span className="field-hint">Enter your 8-digit SAP ID (5900xxxx or 5001xxxx)</span>
            <input
              name="sapId"
              value={form.sapId}
              onChange={handleChange}
              inputMode="numeric"
              autoComplete="off"
              required
            />
            {showError('sapId') && <span className="field-error">{showError('sapId')}</span>}
          </label>
          <label>
            College
            <input value={COLLEGE_NAME} readOnly aria-readonly="true" />
          </label>
          <label>
            Student email
            <input
              type="email"
              value={email}
              readOnly
              aria-readonly="true"
              placeholder="firstname.1234@stu.upes.ac.in"
            />
          </label>
          <label>
            Password
            <span className="field-hint">At least 6 characters</span>
            <input
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              autoComplete="new-password"
              required
            />
            {showError('password') && <span className="field-error">{showError('password')}</span>}
          </label>
          <label>
            Confirm password
            <input
              type="password"
              name="confirmPassword"
              value={form.confirmPassword}
              onChange={handleChange}
              autoComplete="new-password"
              required
            />
            {showError('confirmPassword') && (
              <span className="field-error">{showError('confirmPassword')}</span>
            )}
          </label>
          <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>
        <p className="auth-switch">
          Already registered? <Link to="/login">Log in</Link>
        </p>
      </div>
    </div>
  );
}
