import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Home } from './Home';
import { Landing } from './Landing';

/** "/": the landing page for signed-out visitors, the search for everyone else. */
export function Welcome() {
  const { user, loading } = useAuth();
  const [params] = useSearchParams();
  // A shared search link (/?category=music) still opens the search.
  if (user || params.size > 0) return <Home />;
  if (loading) return <div className="page muted">Loading…</div>;
  return <Landing />;
}
