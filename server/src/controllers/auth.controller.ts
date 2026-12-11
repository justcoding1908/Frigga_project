import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import { env } from '../config/env';
import { User } from '../models/User';
import type { LoginBody, RegisterBody } from '../schemas/auth';
import { clearAuthCookie, setAuthCookie } from '../utils/authCookie';
import { conflict, unauthorized } from '../utils/HttpError';
import { signToken } from '../utils/jwt';

// Minimum cost in tests only, to keep the suites fast.
const BCRYPT_ROUNDS = env.NODE_ENV === 'test' ? 4 : 12;
// Compared against when the email is unknown, so response time doesn't reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('nearbuzz-dummy-password', BCRYPT_ROUNDS);

export async function register(req: Request, res: Response) {
  const { name, email, password, role } = req.valid!.body as RegisterBody;

  if (await User.exists({ email })) throw conflict('Email already registered');

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({ name, email, passwordHash, role });

  setAuthCookie(res, signToken({ sub: user.id, role: user.role }));
  res.status(201).json({ user });
}

export async function login(req: Request, res: Response) {
  const { email, password } = req.valid!.body as LoginBody;

  const user = await User.findOne({ email }).select('+passwordHash');
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw unauthorized('Invalid email or password');

  setAuthCookie(res, signToken({ sub: user.id, role: user.role }));
  res.json({ user });
}

export function logout(_req: Request, res: Response) {
  clearAuthCookie(res);
  res.status(204).end();
}

export async function me(req: Request, res: Response) {
  const user = await User.findById(req.user!.id);
  if (!user) throw unauthorized();
  res.json({ user });
}
