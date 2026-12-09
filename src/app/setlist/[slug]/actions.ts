'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { notifyManagers } from '@/lib/notify';
import { fmtLong, fullLabel } from '@/lib/schedule';
import { SESSIONS } from '@/lib/constants';

// Halaman publik tanpa login: hanya pelayan yang benar-benar terdaftar di ibadah itu yang bisa memakai aksi ini.
const s = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const flash = (slug: string, k: 'ok' | 'err', msg: string): never =>
  redirect(`/setlist/${slug}?${k}=${encodeURIComponent(msg)}`);

async function loadFor(slug: string, servantId: string) {
  const svc = await db.service.findUnique({ where: { slug }, include: { assignments: true } });
  if (!svc || !svc.assignments.some((a) => a.servantId === servantId)) return null;
  const servant = await db.servant.findUnique({ where: { id: servantId } });
  return servant ? { svc, servant } : null;
}
const invalid = 'Pelayan tidak terdaftar pada ibadah ini.';

/** RSVP: tandai hadir latihan & ibadah, lalu kabari Admin dan PIC. */
export async function confirmAttendance(fd: FormData) {
  const slug = s(fd, 'slug'), servantId = s(fd, 'servantId');
  const hit = await loadFor(slug, servantId);
  if (!hit) return flash(slug, 'err', invalid);
  const { svc, servant } = hit;
  const before = await db.attendance.count({ where: { serviceId: svc.id, servantId } });
  await db.$transaction(
    ['LATIHAN', 'IBADAH'].map((kind) =>
      db.attendance.upsert({
        where: { serviceId_servantId_kind: { serviceId: svc.id, servantId, kind } },
        update: { confirmedAt: new Date() },
        create: { serviceId: svc.id, servantId, kind },
      }),
    ),
  );
  if (before < 2) {
    const title = SESSIONS[svc.session as keyof typeof SESSIONS] ?? svc.session;
    await notifyManagers(svc.picId, 'RSVP', `Konfirmasi hadir: ${fullLabel(servant)}`,
      `Hadir latihan & ibadah ${title}, ${fmtLong(svc.date.toISOString().slice(0, 10))}.`);
  }
  revalidatePath(`/setlist/${slug}`);
  return flash(slug, 'ok', `Terima kasih, ${fullLabel(servant)}. Kehadiran latihan & ibadah sudah dicatat.`);
}

/** Ajukan pengganti: tidak mengubah jadwal, hanya mengirim permintaan ke Laci Notifikasi Admin/PIC. */
export async function requestSubstitute(fd: FormData) {
  const slug = s(fd, 'slug'), servantId = s(fd, 'servantId');
  const reason = s(fd, 'reason').slice(0, 300);
  if (!reason) return flash(slug, 'err', 'Tulis alasan singkat untuk permintaan pengganti.');
  const hit = await loadFor(slug, servantId);
  if (!hit) return flash(slug, 'err', invalid);
  const { svc, servant } = hit;
  const title = SESSIONS[svc.session as keyof typeof SESSIONS] ?? svc.session;
  await notifyManagers(svc.picId, 'TUKAR', `Permintaan pengganti: ${fullLabel(servant)}`,
    `${title}, ${fmtLong(svc.date.toISOString().slice(0, 10))}. Alasan: ${reason}`);
  return flash(slug, 'ok', 'Permintaan pengganti sudah dikirim ke PIC dan Admin.');
}
