import { cookies } from 'next/headers';
import { readToken, signToken, type SessionData } from './token';

const COOKIE = 'sid';

export async function createSession(s: SessionData) {
  cookies().set(COOKIE, await signToken(s), {
    httpOnly: true, sameSite: 'lax', path: '/', maxAge: 12 * 3600,
    secure: process.env.NODE_ENV === 'production',
  });
}
export const getSession = () => readToken(cookies().get(COOKIE)?.value);
export const destroySession = () => cookies().delete(COOKIE);
