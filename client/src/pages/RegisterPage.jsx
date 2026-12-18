import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import FormField from '../components/FormField';
import ErrorBanner from '../components/ErrorBanner';
import { validateRegister } from '../utils/validation';
import { getErrorMessage, getFieldErrors } from '../api/errors';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    const validationErrors = validateRegister(form);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSubmitting(true);
    try {
      await register({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      navigate('/groups', { replace: true });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setServerError(getErrorMessage(err, 'Could not create your account.'));
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="card auth-card">
        <h1>Create your account</h1>
        <p className="muted">Split bills with friends without the awkward maths.</p>
        <form onSubmit={handleSubmit} noValidate className="form">
          <ErrorBanner message={serverError} />
          <FormField label="Name" htmlFor="reg-name" error={errors.name}>
            <input
              id="reg-name"
              name="name"
              autoComplete="name"
              maxLength={50}
              value={form.name}
              onChange={update}
              autoFocus
            />
          </FormField>
          <FormField label="Email" htmlFor="reg-email" error={errors.email}>
            <input id="reg-email" name="email" type="email" autoComplete="email" value={form.email} onChange={update} />
          </FormField>
          <FormField label="Password" htmlFor="reg-password" error={errors.password} hint="At least 8 characters">
            <input
              id="reg-password"
              name="password"
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={update}
            />
          </FormField>
          <FormField label="Confirm password" htmlFor="reg-confirm" error={errors.confirmPassword}>
            <input
              id="reg-confirm"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              value={form.confirmPassword}
              onChange={update}
            />
          </FormField>
          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Creating account…' : 'Create account'}
          </button>
        </form>
        <p className="auth-switch">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </div>
    </div>
  );
}
