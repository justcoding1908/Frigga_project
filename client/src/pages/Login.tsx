import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { errorMessage } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { DemoLogin } from '../components/DemoLogin';
import { safeNext } from '../lib/nextPath';
import { useTitle } from '../hooks/useTitle';

export function Login() {
  useTitle('Log in');
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function signIn(email: string, password: string) {
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      navigate(safeNext(params.get('next')), { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void signIn(email, password);
  }

  return (
    <div className="page">
      <h1>Log in</h1>
      <form className="form" onSubmit={onSubmit} autoComplete="off">
        <input type="email" name="email" autoComplete="off" aria-label="Email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input
          type="password"
          name="password"
          autoComplete="off"
          aria-label="Password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && (
          <p className="alert alert-error" role="alert">
            {error}
          </p>
        )}
        <button className={`btn btn-primary${busy ? ' is-loading' : ''}`} disabled={busy}>
          Log in
        </button>
      </form>
      <DemoLogin busy={busy} onPick={(demoEmail, demoPassword) => void signIn(demoEmail, demoPassword)} />
      <p>
        New here? <Link to={next ? `/register?next=${encodeURIComponent(next)}` : '/register'}>Create an account</Link>
      </p>
    </div>
  );
}
