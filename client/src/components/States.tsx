import type { ReactNode } from 'react';
import { errorMessage } from '../api/client';
import { CategoryIcon } from './CategoryIcon';

/** Grey card shapes in the place where the real cards will appear. */
export function SkeletonCards({ label, count = 4, cover = false }: { label: string; count?: number; cover?: boolean }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      <ul className="event-grid" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <li key={i} className="card skeleton-card">
            {cover && <div className="skeleton skeleton-cover" />}
            <div className="skeleton skeleton-chip" />
            <div className="skeleton skeleton-title" />
            <div className="skeleton skeleton-line" />
            <div className="skeleton skeleton-line skeleton-short" />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The shape of the event page while it loads. */
export function SkeletonDetail({ label }: { label: string }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      <div className="card skeleton-card" aria-hidden="true">
        <div className="skeleton skeleton-cover" />
        <div className="skeleton skeleton-title" />
        <div className="skeleton skeleton-line" />
        <div className="skeleton skeleton-line skeleton-short" />
      </div>
    </div>
  );
}

/** Nothing to show: says so kindly and, where there is one, offers the next step. */
export function EmptyState({ title, icon = 'other', children }: { title: string; icon?: string; children?: ReactNode }) {
  return (
    <div className="empty card">
      <span className={`empty-icon badge-${icon}`} aria-hidden="true">
        <CategoryIcon category={icon} />
      </span>
      <p className="empty-title">{title}</p>
      {children}
    </div>
  );
}

export function ErrorState({ title, error, onRetry }: { title: string; error: unknown; onRetry?: () => void }) {
  return (
    <div className="alert alert-error error-state" role="alert">
      <strong>{title}</strong>
      <span>{errorMessage(error)}</span>
      {onRetry && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
