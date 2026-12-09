'use server';
import bcrypt from 'bcryptjs';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { notifyAll } from '@/lib/notify';

const back = (k: 'ok' | 'err', msg: string): never => redirect(`/admin/users?${k}=${encodeURIComponent(msg)}`);
const s = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const roleOf = (v: string) => (v === 'ADMIN' ? 'ADMIN' : 'PIC');

async function adminTersisa(exceptId: string) {
  return db.user.count({ where: { role: 'ADMIN', active: true, id: { not: exceptId } } });
}

export async function createUser(fd: FormData) {
  await requireAdmin();
  const username = s(fd, 'username').toLowerCase(), name = s(fd, 'name'), pw = String(fd.get('password') ?? '');
  if (!/^[a-z0-9._-]{3,24}$/.test(username)) back('err', 'Nama pengguna 3–24 karakter: huruf kecil, angka, titik, strip.');
  if (!name) back('err', 'Nama tampilan wajib diisi.');
  if (pw.length < 8) back('err', 'Kata sandi minimal 8 karakter.');
  try {
    await db.user.create({ data: { username, name, role: roleOf(s(fd, 'role')), passwordHash: await bcrypt.hash(pw, 10) } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') back('err', 'Nama pengguna itu sudah dipakai.');
    throw e;
  }
  revalidatePath('/admin/users');
  back('ok', `Akun ${username} dibuat.`);
}

export async function updateUser(fd: FormData) {
  const me = await requireAdmin();
  const id = s(fd, 'id'), name = s(fd, 'name'), role = roleOf(s(fd, 'role'));
  if (!name) back('err', 'Nama tampilan wajib diisi.');
  if (id === me.id && role !== 'ADMIN') back('err', 'Peran akunmu sendiri tidak bisa diturunkan.');
  await db.user.update({ where: { id }, data: { name, role } });
  revalidatePath('/admin/users');
  back('ok', 'Perubahan disimpan.');
}

export async function toggleActive(fd: FormData) {
  const me = await requireAdmin();
  const id = s(fd, 'id');
  const u = await db.user.findUnique({ where: { id } });
  if (!u) return back('err', 'Akun tidak ditemukan.');
  if (u.active && (id === me.id || (u.role === 'ADMIN' && (await adminTersisa(id)) === 0)))
    back('err', 'Akun ini tidak bisa dinonaktifkan (akunmu sendiri / Admin terakhir).');
  await db.user.update({ where: { id }, data: { active: !u.active, failedCount: 0, lockedUntil: null } });
  revalidatePath('/admin/users');
  back('ok', u.active ? 'Akun dinonaktifkan.' : 'Akun diaktifkan.');
}

/** Hapus permanen. Akun sendiri dan Super Admin aktif terakhir dilindungi. */
export async function deleteUser(fd: FormData) {
  const me = await requireAdmin();
  const id = s(fd, 'id');
  const u = await db.user.findUnique({ where: { id } });
  if (!u) return back('err', 'Akun tidak ditemukan.');
  if (id === me.id) return back('err', 'Akunmu sendiri tidak bisa dihapus.');
  if (u.role === 'ADMIN' && u.active && (await db.user.count({ where: { role: 'ADMIN', active: true } })) <= 1)
    return back('err', 'Super Admin terakhir tidak bisa dihapus.');
  await db.user.delete({ where: { id } });
  await notifyAll('UBAH', `Akun dihapus: ${u.username}`, `Dihapus permanen oleh ${me.name}.`);
  revalidatePath('/admin/users');
  revalidatePath('/', 'layout');
  back('ok', `Akun ${u.username} dihapus permanen.`);
}

export async function resetPassword(fd: FormData) {
  await requireAdmin();
  const id = s(fd, 'id'), pw = String(fd.get('password') ?? '');
  if (pw.length < 8) back('err', 'Kata sandi baru minimal 8 karakter.');
  await db.user.update({ where: { id }, data: { passwordHash: await bcrypt.hash(pw, 10), failedCount: 0, lockedUntil: null } });
  revalidatePath('/admin/users');
  back('ok', 'Kata sandi diganti.');
}
