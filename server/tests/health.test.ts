import request from 'supertest';
import mongoose from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';

const app = createApp();

describe('GET /api/health', () => {
  it('returns ok when the database answers', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', db: 'up' });
  });

  it.each([
    ['refuses', () => Promise.reject(new Error('gone'))],
    ['never answers', () => new Promise(() => {})],
  ])('returns 503 when the database %s', async (_name, ping) => {
    vi.spyOn(mongoose.connection.db!, 'admin').mockReturnValue({ ping } as never);
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'error', db: 'down' });
    vi.restoreAllMocks();
  });

  it('allows credentials only for the configured client origin', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Route not found' });
  });
});
