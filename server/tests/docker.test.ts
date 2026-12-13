import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { User } from '../src/models/User';
import { isEmptyDatabase, seedDatabase } from '../src/scripts/seedData';

describe('what the Docker setup relies on', () => {
  afterEach(() => {
    env.TRUST_PROXY = 0;
  });

  it('counts a database as empty only before anything is in it', async () => {
    expect(await isEmptyDatabase()).toBe(true);
    await User.create({ name: 'Real Person', email: 'real@example.com', passwordHash: 'x', role: 'user' });
    expect(await isEmptyDatabase()).toBe(false);
  });

  it('is no longer empty after seeding, so a second run leaves it alone', async () => {
    await seedDatabase();
    expect(await isEmptyDatabase()).toBe(false);
  });

  it('believes a proxy about addresses only when told there is one', () => {
    expect(createApp().get('trust proxy')).toBe(false);
    env.TRUST_PROXY = 1;
    expect(createApp().get('trust proxy')).toBe(1);
  });
});
