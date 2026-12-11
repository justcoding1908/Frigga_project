import type { Express } from 'express';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent';

let counter = 0;

export interface TestAccount {
  agent: TestAgent;
  id: string;
  email: string;
}

/** Registers a fresh account and returns an agent that carries its auth cookie. */
export async function registerAs(app: Express, role: 'user' | 'organizer', name: string = role): Promise<TestAccount> {
  counter += 1;
  const email = `${role}${counter}-${Date.now()}@test.io`;
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({ name, email, password: 'password123', role });
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { agent, id: res.body.user.id as string, email };
}

export const inDays = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();

/** Moves a point roughly `km` kilometres north of `lat`. */
export const kmNorth = (lat: number, km: number) => lat + km / 111.32;
