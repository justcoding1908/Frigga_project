import { api } from './client';
import type { Role, User } from './types';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role: Role;
}

export async function fetchMe(): Promise<User> {
  const res = await api.get<{ user: User }>('/auth/me');
  return res.data.user;
}

export async function login(email: string, password: string): Promise<User> {
  const res = await api.post<{ user: User }>('/auth/login', { email, password });
  return res.data.user;
}

export async function register(input: RegisterInput): Promise<User> {
  const res = await api.post<{ user: User }>('/auth/register', input);
  return res.data.user;
}

export async function logout(): Promise<void> {
  await api.post('/auth/logout');
}
