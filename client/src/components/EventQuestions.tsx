import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { errorMessage } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useDeleteMessage, useMessages, usePostMessage } from '../hooks/queries';
import { formatDateTime } from '../lib/dates';
import { ConfirmButton } from './ConfirmButton';

const MAX_LENGTH = 500;

/** The public question-and-answer section on the event page. */
export function EventQuestions({ eventId, organizerId }: { eventId: string; organizerId?: string }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  const messages = useMessages(eventId);
  const post = usePostMessage(eventId);
  const remove = useDeleteMessage(eventId);
  const [text, setText] = useState('');
  const isOrganizer = !!user && user.id === organizerId;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    // Cleared only once it's sent, so a failed message isn't lost.
    post.mutate(text.trim(), { onSuccess: () => setText('') });
  }

  return (
    <section className="card questions" aria-labelledby="questions-title">
      <h2 id="questions-title">Questions and chat</h2>
      <p className="muted">Everyone can see these messages.</p>

      {messages.isPending && <p className="muted">Loading messages…</p>}
      {/* A failed refresh keeps showing what was already loaded. */}
      {messages.isError && !messages.data && (
        <p className="alert alert-error" role="alert">
          Could not load messages: {errorMessage(messages.error)}
        </p>
      )}
      {messages.data?.length === 0 && <p className="muted">No messages yet. Ask the first question.</p>}

      {!!messages.data?.length && (
        <ul className="message-list">
          {messages.data.map((m) => (
            <li key={m.id} className={`message${m.fromOrganizer ? ' message-organizer' : ''}`}>
              <div className="message-head">
                <strong>{m.author.name}</strong>
                {m.fromOrganizer && <span className="message-tag">Organizer</span>}
                <span className="muted">{formatDateTime(m.createdAt)}</span>
              </div>
              <p>{m.text}</p>
              {user && (isOrganizer || m.author.id === user.id) && (
                <ConfirmButton
                  label="Delete"
                  question="Delete this message?"
                  confirmLabel="Yes, delete"
                  busy={remove.isPending && remove.variables === m.id}
                  onConfirm={() => remove.mutate(m.id)}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {remove.error && (
        <p className="field-error" role="alert">
          {errorMessage(remove.error)}
        </p>
      )}

      {!loading &&
        (user ? (
          <form className="message-form" onSubmit={submit}>
            <div className="field">
              <label htmlFor="message-text">Your question or comment</label>
              <textarea
                id="message-text"
                rows={3}
                maxLength={MAX_LENGTH}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </div>
            {post.error && (
              <p className="field-error" role="alert">
                {errorMessage(post.error)}
              </p>
            )}
            <button
              type="submit"
              className={`btn btn-primary${post.isPending ? ' is-loading' : ''}`}
              disabled={post.isPending || !text.trim()}
            >
              Post
            </button>
          </form>
        ) : (
          <Link
            className="btn btn-secondary"
            to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`}
          >
            Log in to ask a question
          </Link>
        ))}
    </section>
  );
}
