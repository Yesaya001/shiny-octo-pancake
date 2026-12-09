'use server';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';

export async function markAllRead() {
  const u = await requireUser();
  await db.notification.updateMany({ where: { userId: u.id, readAt: null }, data: { readAt: new Date() } });
  revalidatePath('/', 'layout');
}
export async function clearAll() {
  const u = await requireUser();
  await db.notification.deleteMany({ where: { userId: u.id } });
  revalidatePath('/', 'layout');
}
