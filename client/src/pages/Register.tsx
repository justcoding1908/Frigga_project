import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { errorMessage } from '../api/client';
import type { Role } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { safeNext } from '../lib/nextPath';
import { useTitle } from '../hooks/useTitle';

export function Register() {
  useTitle('Sign up');
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // The landing page's organizer button preselects the account type.
  const role: Role = params.get('role') === 'organizer' ? 'organizer' : 'user';
  const [form, setForm] = useState({ name: '', email: '', password: '', role });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await register(form);
      navigate(safeNext(params.get('next')), { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <h1>Create an account</h1>
      <form className="form" onSubmit={onSubmit} autoComplete="off">
        <input name="name" autoComplete="off" aria-label="Name" placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <input
          type="email"
          name="email"
          autoComplete="off"
          aria-label="Email"
          placeholder="Email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          required
        />
        <input
          type="password"
          autoComplete="new-password"
          aria-label="Password"
          placeholder="Password (8+ characters)"
          minLength={8}
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          required
        />
        <select aria-label="Account type" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
          <option value="user">I want to find events</option>
          <option value="organizer">I organize events</option>
        </select>
        {error && (
          <p className="alert alert-error" role="alert">
            {error}
          </p>
        )}
        <button className={`btn btn-primary${busy ? ' is-loading' : ''}`} disabled={busy}>
          Sign up
        </button>
      </form>
    </div>
  );
}
