// Dipisah dari session.ts supaya aman dipakai di middleware (edge runtime).
import { SignJWT, jwtVerify } from 'jose';

export type Role = 'ADMIN' | 'PIC';
export type SessionData = { uid: string; role: Role; name: string };

const key = () => new TextEncoder().encode(process.env.AUTH_SECRET ?? '');

export const signToken = (s: SessionData) =>
  new SignJWT({ ...s }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('12h').sign(key());

export async function readToken(t?: string): Promise<SessionData | null> {
  if (!t || !process.env.AUTH_SECRET) return null;
  try {
    const { payload } = await jwtVerify(t, key());
    return payload as unknown as SessionData;
  } catch {
    return null;
  }
}
