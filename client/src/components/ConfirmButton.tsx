import { useState } from 'react';

interface Props {
  label: string;
  question: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
}

/** A destructive button that asks for confirmation inline before acting. */
export function ConfirmButton({ label, question, confirmLabel, busy = false, onConfirm }: Props) {
  const [asking, setAsking] = useState(false);

  if (!asking) {
    return (
      <button type="button" className="btn btn-danger btn-sm" onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }

  return (
    <div className="confirm" role="group" aria-label={question}>
      <span>{question}</span>
      <button
        type="button"
        className={`btn btn-danger btn-sm${busy ? ' is-loading' : ''}`}
        disabled={busy}
        onClick={onConfirm}
      >
        {confirmLabel}
      </button>
      {/* Focus moves here so keyboard users land on the safe choice. */}
      <button type="button" autoFocus className="btn btn-secondary btn-sm" disabled={busy} onClick={() => setAsking(false)}>
        Keep it
      </button>
    </div>
  );
}
