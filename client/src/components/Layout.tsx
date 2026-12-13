import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useLiveSeats } from '../hooks/useLiveSeats';

export function Layout() {
  const { user, loading, logout } = useAuth();
  const [open, setOpen] = useState(false);
  useLiveSeats();
  const location = useLocation();
  const [lastPath, setLastPath] = useState(location.pathname);

  // Close the phone menu after navigating.
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname);
    setOpen(false);
  }

  return (
    <>
      <header className="nav">
        <div className="nav-inner">
          <Link to="/" className="brand">
            NearBuzz
          </Link>
          <button
            type="button"
            className="btn btn-ghost nav-toggle"
            aria-expanded={open}
            aria-controls="nav-links"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? 'Close menu' : 'Menu'}
          </button>
          <nav id="nav-links" className={`nav-links${open ? ' is-open' : ''}`} aria-label="Main">
            <NavLink to="/events" end>
              Events
            </NavLink>
            {!loading && user && <NavLink to="/bookings">My Bookings</NavLink>}
            {!loading && user?.role === 'organizer' && <NavLink to="/organizer">My events</NavLink>}
            {!loading &&
              (user ? (
                <>
                  <span className="nav-user">
                    {user.name} ({user.role})
                  </span>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => void logout()}>
                    Log out
                  </button>
                </>
              ) : (
                <>
                  <NavLink to="/login">Log in</NavLink>
                  <Link to="/register" className="btn btn-primary btn-sm">
                    Sign up
                  </Link>
                </>
              ))}
          </nav>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="footer">
        <p>
          <strong>NearBuzz</strong> · events near you · <Link to="/events">Browse events</Link>
        </p>
      </footer>
    </>
  );
}
