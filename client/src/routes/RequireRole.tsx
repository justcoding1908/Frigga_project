import { Link, Outlet } from 'react-router-dom';
import type { Role } from '../api/types';
import { useAuth } from '../auth/AuthContext';

/** Use inside <RequireAuth>. Shows a message when the signed-in user has the wrong role. */
export function RequireRole({ role }: { role: Role }) {
  const { user } = useAuth();
  if (!user || user.role !== role) {
    return (
      <div className="page">
        <div className="alert alert-error" role="alert">
          This page is for {role === 'organizer' ? 'organizers' : 'attendees'} only.
        </div>
        <Link to="/events">Back to events</Link>
      </div>
    );
  }
  return <Outlet />;
}
