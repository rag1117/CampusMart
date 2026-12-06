import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

const COLLEGE_NAME = 'UPES';
const BASIC_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EMPTY_TOUCHED = {
  name: false,
  sapId: false,
  email: false,
  password: false,
  confirmPassword: false,
};

function fieldErrors(form) {
  const name = form.name.trim();
  const sapId = form.sapId.trim();
  const email = form.email.trim();
  const errors = {};

  if (!name) {
    errors.name = 'Full name is required';
  }

  if (!sapId) {
    errors.sapId = 'SAP ID is required';
  }

  if (!email) {
    errors.email = 'Student email is required';
  } else if (!BASIC_EMAIL_PATTERN.test(email)) {
    errors.email = 'Enter a valid email address';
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
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [touched, setTouched] = useState(EMPTY_TOUCHED);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const errors = fieldErrors(form);
  const canSubmit = Object.keys(errors).length === 0 && !submitting;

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

    if (submitting || Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);

    try {
      await register({
        name: form.name.trim(),
        sapId: form.sapId.trim(),
        college: COLLEGE_NAME,
        email: form.email.trim(),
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
          CampusMart is for UPES students. Enter your full name, 9-digit SAP ID, and UPES student
          email to create an account.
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
            <span className="field-hint">Enter your 9-digit UPES SAP ID</span>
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
              name="email"
              value={form.email}
              onChange={handleChange}
              autoComplete="email"
              placeholder="Enter your UPES student email"
              required
            />
            {showError('email') && <span className="field-error">{showError('email')}</span>}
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
