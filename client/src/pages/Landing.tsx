import { Link } from 'react-router-dom';
import { CategoryIcon } from '../components/CategoryIcon';
import { CATEGORIES } from '../api/types';
import { useTitle } from '../hooks/useTitle';

const PATHS = [
  {
    role: 'user',
    icon: 'music',
    title: 'I want to go out',
    text: 'Find events close to you, book a seat and ask the organizer questions.',
    next: '/events',
    login: 'Log in as attendee',
    signup: 'Sign up as attendee',
  },
  {
    role: 'organizer',
    icon: 'market',
    title: 'I organize events',
    text: 'List your event, pin it on the map, set the price and see who is coming.',
    next: '/organizer',
    login: 'Log in as organizer',
    signup: 'Sign up as organizer',
  },
];

/** The first thing a signed-out visitor sees: pick which kind of account to use. */
export function Landing() {
  useTitle();
  return (
    <div className="page landing">
      <div className="landing-stickers" aria-hidden="true">
        {CATEGORIES.slice(0, 7).map((c) => (
          <span key={c} className={`landing-sticker badge-${c}`}>
            <CategoryIcon category={c} />
          </span>
        ))}
      </div>
      <h1>Something fun is happening nearby</h1>
      <p className="landing-lead">NearBuzz shows you events around you. How would you like to join in?</p>
      <div className="landing-paths">
        {PATHS.map((path) => (
          <section key={path.role} className={`landing-path landing-path-${path.role}`}>
            <span className={`landing-sticker badge-${path.icon}`} aria-hidden="true">
              <CategoryIcon category={path.icon} />
            </span>
            <h2>{path.title}</h2>
            <p>{path.text}</p>
            <Link className="btn btn-primary" to={`/login?next=${encodeURIComponent(path.next)}`}>
              {path.login}
            </Link>
            <Link className="btn btn-secondary" to={`/register?role=${path.role}&next=${encodeURIComponent(path.next)}`}>
              {path.signup}
            </Link>
          </section>
        ))}
      </div>
      <p>
        Just looking? <Link to="/events">Browse events without an account</Link>
      </p>
    </div>
  );
}
