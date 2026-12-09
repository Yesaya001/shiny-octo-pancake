import { redirect } from 'next/navigation';
import { db } from './db';
import { getSession } from './session';

/** Cek token + pastikan akun masih ada dan aktif (akun yang dinonaktifkan langsung terkunci keluar). */
export async function requireUser() {
  const s = await getSession();
  if (!s) redirect('/login');
  const u = await db.user.findUnique({ where: { id: s.uid } });
  if (!u || !u.active) redirect('/login');
  return u;
}
export async function requireAdmin() {
  const u = await requireUser();
  if (u.role !== 'ADMIN') redirect('/dashboard');
  return u;
}
