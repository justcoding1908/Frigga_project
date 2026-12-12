import { Fragment } from 'react';
import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { safeNext } from '../lib/nextPath';

/** Login and sign-up. Signed-in visitors go to ?next=, or home. */
export function GuestOnly() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [params] = useSearchParams();

  if (loading) return <div className="page muted">Loading…</div>;
  // Signing in on the page lands here too, so this must agree with where the form navigates.
  if (user) return <Navigate to={safeNext(params.get('next'))} replace />;
  // A new key on every visit, so the form starts empty even if it is already on screen.
  return (
    <Fragment key={location.key}>
      <Outlet />
    </Fragment>
  );
}
