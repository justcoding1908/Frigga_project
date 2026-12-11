import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { User } from '../src/models/User';

const app = createApp();
const creds = { name: 'Asha', email: 'Asha@Example.com', password: 'password123', role: 'organizer' };

function authCookie(res: request.Response): string | undefined {
  const cookies = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
  return cookies.find((c) => c.startsWith('nb_token='));
}

describe('auth', () => {
  it('register sets an httpOnly, SameSite=Lax, 7-day cookie and returns the user without the hash', async () => {
    const res = await request(app).post('/api/auth/register').send(creds);
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: 'Asha', email: 'asha@example.com', role: 'organizer' });
    expect(res.body.user.passwordHash).toBeUndefined();

    const cookie = authCookie(res)!;
    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Max-Age=604800/);
    expect(cookie).not.toMatch(/Secure/i); // secure only in production
  });

  it('defaults role to user', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...creds, role: undefined });
    expect(res.body.user.role).toBe('user');
  });

  it('rejects a duplicate email with 409', async () => {
    await request(app).post('/api/auth/register').send(creds);
    const res = await request(app).post('/api/auth/register').send({ ...creds, email: 'asha@example.com' });
    expect(res.status).toBe(409);
  });

  it('rejects invalid input with 400', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: 'nope', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });

  it('logs in, then /auth/me returns the user', async () => {
    await request(app).post('/api/auth/register').send(creds);
    const agent = request.agent(app);
    const login = await agent.post('/api/auth/login').send({ email: creds.email, password: creds.password });
    expect(login.status).toBe(200);
    expect(authCookie(login)).toBeDefined();

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('asha@example.com');
  });

  it('rejects a wrong password and an unknown email with the same 401', async () => {
    await request(app).post('/api/auth/register').send(creds);
    const wrong = await request(app).post('/api/auth/login').send({ email: creds.email, password: 'wrongpass1' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'x@y.io', password: 'wrongpass1' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('/auth/me returns 401 without a cookie or with a forged token', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    const forged = jwt.sign({ role: 'organizer' }, 'some-other-secret-which-is-long-enough', { subject: 'x' });
    const res = await request(app).get('/api/auth/me').set('Cookie', `nb_token=${forged}`);
    expect(res.status).toBe(401);
  });

  it('/auth/me returns 401 once the user no longer exists', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send(creds);
    await User.deleteMany({});
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('logout clears the cookie', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send(creds);
    const out = await agent.post('/api/auth/logout');
    expect(out.status).toBe(204);
    expect(authCookie(out)).toMatch(/nb_token=;/);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
});
