'use server';
import bcrypt from 'bcryptjs';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { createSession } from '@/lib/session';

export type LoginState = { error?: string } | undefined;

const DUMMY = bcrypt.hashSync('dummy', 10); // supaya waktu respons sama walau username tidak ada
const MAX_SALAH = 5;
const KUNCI_MENIT = 15;

export async function login(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const username = String(fd.get('username') ?? '').trim().toLowerCase();
  const password = String(fd.get('password') ?? '');
  const salah = { error: 'Nama pengguna atau kata sandi salah.' };
  if (!username || !password) return { error: 'Isi nama pengguna dan kata sandi.' };

  const u = await db.user.findUnique({ where: { username } });
  if (!u) {
    await bcrypt.compare(password, DUMMY);
    return salah;
  }
  if (u.lockedUntil && u.lockedUntil > new Date()) {
    const m = Math.ceil((u.lockedUntil.getTime() - Date.now()) / 60000);
    return { error: `Terlalu sering salah. Coba lagi dalam ${m} menit.` };
  }
  if (!(await bcrypt.compare(password, u.passwordHash))) {
    const n = u.failedCount + 1;
    await db.user.update({
      where: { id: u.id },
      data: n >= MAX_SALAH ? { failedCount: 0, lockedUntil: new Date(Date.now() + KUNCI_MENIT * 60000) } : { failedCount: n },
    });
    return salah;
  }
  if (!u.active) return { error: 'Akun ini dinonaktifkan. Hubungi Super Admin.' };

  await db.user.update({ where: { id: u.id }, data: { failedCount: 0, lockedUntil: null, lastLoginAt: new Date() } });
  await createSession({ uid: u.id, role: u.role === 'ADMIN' ? 'ADMIN' : 'PIC', name: u.name });
  redirect('/dashboard');
}
