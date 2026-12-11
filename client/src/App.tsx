import { Link, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import { EventDetail } from './pages/EventDetail';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { Register } from './pages/Register';

export function App() {
  const { user, loading, logout } = useAuth();

  return (
    <>
      <nav className="nav">
        <Link to="/" className="brand">
          NearBuzz
        </Link>
        {loading ? null : user ? (
          <>
            <span className="muted">
              {user.name} ({user.role})
            </span>
            <button onClick={() => void logout()}>Log out</button>
          </>
        ) : (
          <>
            <Link to="/login">Log in</Link>
            <Link to="/register">Sign up</Link>
          </>
        )}
      </nav>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/events/:id" element={<EventDetail />} />
        <Route path="*" element={<div className="page">Page not found</div>} />
      </Routes>
    </>
  );
}
