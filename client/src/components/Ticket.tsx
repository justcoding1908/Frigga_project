import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { getTicket } from '../api/tickets';
import { queryKeys } from '../hooks/queries';
import { ErrorState } from './States';

/** The code as a QR picture. The library is only downloaded when a ticket is opened. */
function QrCode({ text }: { text: string }) {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    let cancelled = false;
    void import('qrcode')
      .then(({ default: QRCode }) => QRCode.toString(text, { type: 'svg', margin: 2 }))
      .then((svg) => !cancelled && setSrc(`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`));
    return () => {
      cancelled = true;
    };
  }, [text]);
  return <img className="ticket-qr" src={src} alt="Your ticket as a QR code" />;
}

/** A "Show ticket" button that opens the attendee's QR code for one event. */
export function Ticket({ eventId }: { eventId: string }) {
  const [open, setOpen] = useState(false);
  const { data, error, refetch } = useQuery({
    // Under the bookings key, so it is cleared with them when the account changes.
    queryKey: [...queryKeys.myBookings, 'ticket', eventId],
    queryFn: () => getTicket(eventId),
    enabled: open,
    // So the screen changes by itself once the organizer scans it.
    refetchInterval: (query) => (query.state.data?.checkedInAt ? false : 5000),
  });

  return (
    <div className="ticket">
      <button type="button" className="btn btn-primary" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? 'Hide ticket' : 'Show ticket'}
      </button>
      {open && error && !data && <ErrorState title="Could not load your ticket" error={error} onRetry={() => void refetch()} />}
      {open && data && (
        <div className="ticket-face">
          {data.checkedInAt ? (
            <p className="ticket-used" role="status">
              Checked in ✓
            </p>
          ) : (
            <p className="muted">Show this at the door.</p>
          )}
          <QrCode text={data.code} />
          <code className="ticket-code">{data.code}</code>
        </div>
      )}
    </div>
  );
}
