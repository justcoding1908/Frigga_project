import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { closeLiveStreams } from '../src/services/liveSeats';
import { inDays, registerAs } from './helpers';

const app = createApp();

describe('live seat counts', () => {
  let server: Server;
  let url: string;
  beforeEach(async () => {
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/live/seats`;
  });
  afterEach(async () => {
    closeLiveStreams();
    await new Promise((resolve) => server.close(resolve));
  });

  /** Opens the stream; next() returns the following data message. */
  async function listen() {
    const res = await fetch(url);
    const reader = res.body!.getReader();
    let buffer = '';
    const next = async (): Promise<unknown> => {
      for (;;) {
        const match = /^data: (.*)\n\n/m.exec(buffer);
        if (match) {
          buffer = buffer.slice(match.index + match[0].length);
          return JSON.parse(match[1]!);
        }
        const { value, done } = await reader.read();
        if (done) throw new Error('Stream ended');
        buffer += new TextDecoder().decode(value);
      }
    };
    return { res, next };
  }

  it('announces bookings, cancellations and capacity changes to every listener', async () => {
    const organizer = await registerAs(app, 'organizer');
    const user = await registerAs(app, 'user');
    const created = await organizer.agent.post('/api/events').send({
      title: 'Book Club', category: 'books', startsAt: inDays(2), endsAt: inDays(2.1), lat: 18.75, lng: 73.4, capacity: 5,
    });
    const id = created.body.event.id as string;

    const first = await listen();
    const second = await listen();
    expect(first.res.headers.get('content-type')).toContain('text/event-stream');

    await user.agent.post(`/api/events/${id}/bookings`);
    expect(await first.next()).toEqual({ eventId: id, seatsBooked: 1, seatsLeft: 4 });
    expect(await second.next()).toEqual({ eventId: id, seatsBooked: 1, seatsLeft: 4 });

    await user.agent.delete(`/api/events/${id}/bookings/me`);
    expect(await first.next()).toEqual({ eventId: id, seatsBooked: 0, seatsLeft: 5 });

    await organizer.agent.patch(`/api/events/${id}`).send({ capacity: 9 });
    expect(await first.next()).toEqual({ eventId: id, seatsBooked: 0, seatsLeft: 9 });
  });
});
