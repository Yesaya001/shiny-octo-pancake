import { db } from './db';

export type NotifType = 'JADWAL' | 'UBAH' | 'TUKAR' | 'LATIHAN' | 'RSVP';

/** Kirim notifikasi ke semua akun aktif (satu baris per akun, jadi status "dibaca" masing-masing terpisah). */
export async function notifyAll(type: NotifType, title: string, body = '') {
  const users = await db.user.findMany({ where: { active: true }, select: { id: true } });
  await db.notification.createMany({ data: users.map((u) => ({ userId: u.id, type, title, body })) });
}

/** Kirim notifikasi hanya ke Super Admin dan PIC Ibadah pada jadwal tertentu (untuk RSVP & permintaan pengganti). */
export async function notifyManagers(picId: string | null, type: NotifType, title: string, body = '') {
  const users = await db.user.findMany({
    where: { active: true, OR: [{ role: 'ADMIN' }, ...(picId ? [{ id: picId }] : [])] },
    select: { id: true },
  });
  if (users.length) await db.notification.createMany({ data: users.map((u) => ({ userId: u.id, type, title, body })) });
}

/** Normalkan nomor WhatsApp ke format 628xxxxxxxx (tanpa +, spasi, atau strip). */
export function normWa(v: string): string {
  let d = String(v ?? '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  return d;
}
