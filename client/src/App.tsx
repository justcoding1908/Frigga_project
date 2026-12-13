import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { EventDetail } from './pages/EventDetail';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { MyBookings } from './pages/MyBookings';
import { NotFound } from './pages/NotFound';
import { Attendees } from './pages/organizer/Attendees';
import { CheckIn } from './pages/organizer/CheckIn';
import { Dashboard } from './pages/organizer/Dashboard';
import { EventCreate } from './pages/organizer/EventCreate';
import { EventEdit } from './pages/organizer/EventEdit';
import { Register } from './pages/Register';
import { Welcome } from './pages/Welcome';
import { GuestOnly } from './routes/GuestOnly';
import { RequireAuth } from './routes/RequireAuth';
import { RequireRole } from './routes/RequireRole';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Welcome />} />
        <Route path="/events" element={<Home />} />
        <Route element={<GuestOnly />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>
        <Route path="/events/:id" element={<EventDetail />} />
        {/* Signed-in pages. */}
        <Route element={<RequireAuth />}>
          <Route path="/bookings" element={<MyBookings />} />
          <Route element={<RequireRole role="organizer" />}>
            <Route path="/organizer" element={<Dashboard />} />
            <Route path="/organizer/events/new" element={<EventCreate />} />
            <Route path="/organizer/events/:id/edit" element={<EventEdit />} />
            <Route path="/organizer/events/:id/attendees" element={<Attendees />} />
            <Route path="/organizer/events/:id/checkin" element={<CheckIn />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
