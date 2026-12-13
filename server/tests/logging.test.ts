import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { Event } from '../src/models/Event';

const lines: string[] = [];
const app = createApp({ log: pino({ level: 'info' }, { write: (line: string) => void lines.push(line) }) });
const logged = () => lines.map((l) => JSON.parse(l));

describe('request logging', () => {
  beforeEach(() => {
    lines.length = 0;
  });

  it('writes one line per request, with the id it sends back', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(logged()).toHaveLength(1);
    expect(logged()[0]).toMatchObject({
      level: 30,
      req: { id: res.headers['x-request-id'], method: 'GET', path: '/api/health' },
      res: { statusCode: 200 },
    });
    expect(logged()[0].responseTime).toEqual(expect.any(Number));
  });

  it('keeps a sensible id from a proxy and replaces anything else', async () => {
    const kept = await request(app).get('/api/health').set('X-Request-Id', 'proxy-12345678');
    expect(kept.headers['x-request-id']).toBe('proxy-12345678');
    const replaced = await request(app).get('/api/health').set('X-Request-Id', 'no spaces {or} braces');
    expect(replaced.headers['x-request-id']).not.toContain(' ');
  });

  it('never logs cookies, passwords or locations', async () => {
    await request(app).post('/api/auth/login').set('Cookie', 'token=secret-cookie').send({ email: 'a@b.co', password: 'secret-password' });
    await request(app).get('/api/events').query({ lat: 23.18159, lng: 79.98641 }).set('Authorization', 'Bearer secret-token');
    const everything = lines.join('');
    for (const secret of ['secret-cookie', 'secret-password', 'secret-token', '23.18159', 'a@b.co']) {
      expect(everything).not.toContain(secret);
    }
    expect(logged()[0].level).toBe(40); // a refused login is a warning
  });

  it('records the error behind a 500 beside the request', async () => {
    vi.spyOn(Event, 'findById').mockImplementation(() => {
      throw new Error('database exploded');
    });
    const res = await request(app).get(`/api/events/${'a'.repeat(24)}`);
    vi.restoreAllMocks();
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Internal server error' });
    expect(logged()[0]).toMatchObject({ level: 50, err: { message: 'database exploded' } });
  });
});
