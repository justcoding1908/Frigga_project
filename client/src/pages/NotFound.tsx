import { Link } from 'react-router-dom';
import { EmptyState } from '../components/States';
import { useTitle } from '../hooks/useTitle';

export function NotFound() {
  useTitle('Page not found');
  return (
    <div className="page">
      <EmptyState title="Page not found">
        <Link className="btn btn-primary" to="/events">
          Browse events
        </Link>
      </EmptyState>
    </div>
  );
}
