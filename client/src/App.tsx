import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { EventDetail } from './pages/EventDetail';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { MyBookings } from './pages/MyBookings';
import { Register } from './pages/Register';
import { RequireAuth } from './routes/RequireAuth';
import { RequireRole } from './routes/RequireRole';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/events/:id" element={<EventDetail />} />
        {/* Signed-in pages. */}
        <Route element={<RequireAuth />}>
          <Route path="/bookings" element={<MyBookings />} />
          {/* Organizer pages are added to this group by the organizer tasks. */}
          <Route element={<RequireRole role="organizer" />} />
        </Route>
        <Route path="*" element={<div className="page">Page not found</div>} />
      </Route>
    </Routes>
  );
}
