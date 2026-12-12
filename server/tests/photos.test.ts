import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { EventPhoto, MAX_PHOTO_BYTES } from '../src/models/EventPhoto';
import { inDays, registerAs, type TestAccount } from './helpers';

const app = createApp();

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const WEBP = Buffer.from('RIFF\u0004\u0000\u0000\u0000WEBPdata', 'latin1');

describe('event photos', () => {
  let organizer: TestAccount;
  let other: TestAccount;
  let user: TestAccount;
  let eventId: string;

  beforeEach(async () => {
    organizer = await registerAs(app, 'organizer');
    other = await registerAs(app, 'organizer');
    user = await registerAs(app, 'user');
    const res = await organizer.agent.post('/api/events').send({
      title: 'Open Mic Night',
      category: 'music',
      startsAt: inDays(3),
      endsAt: inDays(3.1),
      lat: 23.1815,
      lng: 79.9864,
      capacity: 30,
    });
    eventId = res.body.event.id;
  });

  const upload = (who: TestAccount, data: Buffer, id = eventId) =>
    who.agent.post(`/api/events/${id}/photos`).attach('photo', data, 'photo.png');

  it('stores a photo and serves it publicly with its real type', async () => {
    for (const [data, type] of [
      [PNG, 'image/png'],
      [JPEG, 'image/jpeg'],
      [WEBP, 'image/webp'],
    ] as const) {
      const res = await upload(organizer, data);
      expect(res.status).toBe(201);
      const photoId = res.body.event.photoIds.at(-1) as string;

      const served = await request(app).get(`/api/events/${eventId}/photos/${photoId}`);
      expect(served.status).toBe(200);
      expect(served.headers['content-type']).toBe(type);
      expect(served.headers['cross-origin-resource-policy']).toBe('cross-origin');
      expect(Buffer.from(served.body)).toEqual(data);
    }
  });

  it('refuses a file that is not an image, whatever its name says', async () => {
    const res = await upload(organizer, Buffer.from('<script>alert(1)</script>'));
    expect(res.status).toBe(400);
    expect(await EventPhoto.countDocuments()).toBe(0);
  });

  it('refuses a photo over 2 MB and a request without a file', async () => {
    const big = Buffer.concat([PNG, Buffer.alloc(MAX_PHOTO_BYTES)]);
    expect((await upload(organizer, big)).status).toBe(413);
    expect((await organizer.agent.post(`/api/events/${eventId}/photos`)).status).toBe(400);
    const wrongField = organizer.agent.post(`/api/events/${eventId}/photos`).attach('file', PNG, 'a.png');
    expect((await wrongField).status).toBe(400);
    expect(await EventPhoto.countDocuments()).toBe(0);
  });

  it('lets only the owner add or remove photos', async () => {
    const photoId = (await upload(organizer, PNG)).body.event.photoIds[0] as string;
    const url = `/api/events/${eventId}/photos`;

    expect((await upload(other, PNG)).status).toBe(403);
    expect((await upload(user, PNG)).status).toBe(403);
    expect((await request(app).post(url)).status).toBe(401);
    expect((await other.agent.delete(`${url}/${photoId}`)).status).toBe(403);
    expect((await user.agent.delete(`${url}/${photoId}`)).status).toBe(403);
    expect((await request(app).delete(`${url}/${photoId}`)).status).toBe(401);
    expect(await EventPhoto.countDocuments()).toBe(1);
  });

  it('removes a photo and frees its place', async () => {
    const photoId = (await upload(organizer, PNG)).body.event.photoIds[0] as string;
    const url = `/api/events/${eventId}/photos/${photoId}`;

    const res = await organizer.agent.delete(url);
    expect(res.status).toBe(200);
    expect(res.body.event.photoIds).toEqual([]);
    expect((await request(app).get(url)).status).toBe(404);
    expect((await organizer.agent.delete(url)).status).toBe(404);
  });

  it('never keeps more than 3 photos, even when uploads arrive together', async () => {
    const results = await Promise.all(Array.from({ length: 6 }, () => upload(organizer, PNG)));

    expect(results.filter((r) => r.status === 201)).toHaveLength(3);
    expect(results.filter((r) => r.status === 409)).toHaveLength(3);
    expect((await request(app).get(`/api/events/${eventId}`)).body.event.photoIds).toHaveLength(3);
    expect(await EventPhoto.countDocuments()).toBe(3);
  });

  it('deletes photos with their event', async () => {
    await upload(organizer, PNG);
    expect((await organizer.agent.delete(`/api/events/${eventId}`)).status).toBe(204);
    expect(await EventPhoto.countDocuments()).toBe(0);
  });
});
