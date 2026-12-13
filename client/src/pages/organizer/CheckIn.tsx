import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { errorMessage } from '../../api/client';
import { checkIn, getCheckIns } from '../../api/tickets';
import { QrScanner } from '../../components/QrScanner';
import { ErrorState, SkeletonCards } from '../../components/States';
import { useTitle } from '../../hooks/useTitle';

/** The door: scan or type tickets and watch the arrivals count up. */
export function CheckIn() {
  const { id = '' } = useParams();
  const client = useQueryClient();
  const key = ['attendees', id, 'checkin'];
  const stats = useQuery({ queryKey: key, queryFn: () => getCheckIns(id), refetchInterval: 5000 });
  const admit = useMutation({
    mutationFn: (code: string) => checkIn(id, code),
    onSettled: () => client.invalidateQueries({ queryKey: ['attendees', id] }),
  });
  const [typed, setTyped] = useState('');
  useTitle(stats.data ? `Check-in: ${stats.data.title}` : 'Check-in');

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!typed.trim()) return;
    admit.mutate(typed.trim(), { onSuccess: () => setTyped('') });
  }

  return (
    <div className="page check-in">
      <Link to="/organizer">Back to my events</Link>
      <h1>Check-in</h1>
      {stats.isPending && <SkeletonCards label="Loading check-ins…" count={1} />}
      {stats.error && !stats.data && (
        <ErrorState title="Could not load check-ins" error={stats.error} onRetry={() => void stats.refetch()} />
      )}
      {stats.data && (
        <>
          <p className="muted">{stats.data.title}</p>
          <div className="card arrivals">
            <p>
              <strong>{stats.data.arrived}</strong> of {stats.data.total} arrived
            </p>
            <progress className="seat-bar" max={Math.max(1, stats.data.total)} value={stats.data.arrived} aria-label="Arrived" />
          </div>

          {admit.isSuccess && (
            <p className="alert alert-success" role="status">
              ✓ Welcome, {admit.data.name}
            </p>
          )}
          {admit.isError && (
            <p className="alert alert-error" role="alert">
              ✕ {errorMessage(admit.error)}
            </p>
          )}

          <QrScanner onCode={(code) => admit.mutate(code)} />
          <form className="form" onSubmit={submit} autoComplete="off">
            <label className="field">
              Or type the ticket code
              <input value={typed} onChange={(e) => setTyped(e.target.value)} />
            </label>
            <button className={`btn btn-secondary${admit.isPending ? ' is-loading' : ''}`} disabled={admit.isPending}>
              Check in
            </button>
          </form>
        </>
      )}
    </div>
  );
}
