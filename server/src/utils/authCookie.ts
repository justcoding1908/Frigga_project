import type { CookieOptions, Response } from 'express';
import { isProduction } from '../config/env';
import { TOKEN_TTL_SECONDS } from './jwt';

export const AUTH_COOKIE = 'nb_token';

const baseOptions = (): CookieOptions => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: isProduction,
  path: '/',
});

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(AUTH_COOKIE, token, { ...baseOptions(), maxAge: TOKEN_TTL_SECONDS * 1000 });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE, baseOptions());
}
