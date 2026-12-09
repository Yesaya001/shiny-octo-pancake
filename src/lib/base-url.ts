import { headers } from 'next/headers';

/** Alamat dasar aplikasi untuk membuat link publik. Pakai APP_URL bila diisi; jika tidak, dari header permintaan. (Server only) */
export function baseUrl(): string {
  const env = process.env.APP_URL?.trim();
  if (env) return env.replace(/\/$/, '');
  const h = headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (/^(localhost|127\.)/.test(host) ? 'http' : 'https');
  return `${proto}://${host}`;
}
