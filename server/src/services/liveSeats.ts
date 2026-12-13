import type { Request, Response } from 'express';

/**
 * Tells every open page when an event's seat count changes, over server-sent events. Seat counts
 * are public, so one unauthenticated stream serves everybody.
 *
 * The list of listeners lives in this process. With several servers, changes would have to be
 * passed between them first (for example with Redis pub/sub).
 */
const clients = new Set<Response>();
const MAX_CLIENTS = 1000;
const PING_MS = 25_000;

export function publishSeats(event: { _id: unknown; capacity: number; seatsBooked: number }) {
  const data = {
    eventId: String(event._id),
    seatsBooked: event.seatsBooked,
    seatsLeft: Math.max(0, event.capacity - event.seatsBooked),
  };
  for (const res of clients) res.write(`data: ${JSON.stringify(data)}\n\n`);
}

/** GET /live/seats */
export function streamSeats(req: Request, res: Response) {
  if (clients.size >= MAX_CLIENTS) {
    res.status(503).json({ error: 'Too many live connections' });
    return;
  }
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    // Stops nginx from holding messages back.
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 3000\n\n');
  clients.add(res);
  // Keeps proxies from closing a quiet connection.
  const ping = setInterval(() => res.write(': ping\n\n'), PING_MS);
  req.on('close', () => {
    clearInterval(ping);
    clients.delete(res);
  });
}

/** Ends every stream, so that shutting down doesn't wait on them. */
export function closeLiveStreams() {
  for (const res of clients) res.end();
  clients.clear();
}
