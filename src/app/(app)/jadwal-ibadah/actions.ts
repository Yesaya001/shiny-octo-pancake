'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { notifyAll } from '@/lib/notify';
import { positions, sessionTitle } from '@/lib/schedule';
import { checkRefs, conflictNote, loadView, parseServiceForm, writeService } from '@/lib/schedule-db';

const s = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const go = (url: string): never => redirect(url);
const flash = (path: string, k: 'ok' | 'err', msg: string): never => go(`${path}?${k}=${encodeURIComponent(msg)}`);
const refresh = () => { revalidatePath('/jadwal-ibadah'); revalidatePath('/jadwal-bulanan'); revalidatePath('/', 'layout'); };

/** Tambah atau ubah jadwal. Memanggil notifikasi Laci Topbar (JADWAL untuk baru, UBAH untuk perubahan). */
export async function saveService(fd: FormData) {
  const user = await requireUser();
  const id = s(fd, 'id');
  const formUrl = id ? `/jadwal-ibadah/${id}/ubah` : '/jadwal-ibadah/baru';
  const parsed = parseServiceForm(fd);
  if ('error' in parsed) return flash(formUrl, 'err', parsed.error);
  const { input } = parsed;
  const refErr = await checkRefs(input);
  if (refErr) return flash(formUrl, 'err', refErr);
  const dup = await db.service.findUnique({ where: { date_session: { date: input.date, session: input.session } } });
  if (dup && dup.id !== id) return flash(formUrl, 'err', 'Jadwal untuk tanggal dan kebaktian itu sudah ada. Ubah jadwal yang ada, atau pilih sesi lain.');
  if (id && !(await db.service.findUnique({ where: { id } }))) return flash('/jadwal-ibadah', 'err', 'Jadwal tidak ditemukan (mungkin sudah dihapus).');

  const savedId = await writeService(input, id || undefined);
  const view = (await loadView(savedId))!;
  const title = sessionTitle(view);
  await notifyAll(id ? 'UBAH' : 'JADWAL', id ? `Jadwal diubah: ${title}` : `Jadwal baru: ${title}`,
    `${view.theme ? `Tema "${view.theme}". ` : ''}${id ? 'Diubah' : 'Dibuat'} oleh ${user.name}.`);
  refresh();
  return flash(`/jadwal-ibadah/${savedId}`, 'ok', `${id ? 'Jadwal diperbarui.' : 'Jadwal baru dibuat.'}${conflictNote(view)}`);
}

export async function deleteService(fd: FormData) {
  const user = await requireUser();
  const v = await loadView(s(fd, 'id'));
  if (!v) return flash('/jadwal-ibadah', 'err', 'Jadwal tidak ditemukan.');
  await db.service.delete({ where: { id: v.id } });
  await notifyAll('UBAH', `Jadwal dihapus: ${sessionTitle(v)}`, `Dihapus oleh ${user.name}.`);
  refresh();
  return flash('/jadwal-ibadah', 'ok', 'Jadwal dihapus.');
}

/** Ganti / tukar pelayan pada satu slot, dengan catatan alasan. Tercatat di SwapLog dan dikabari lewat notifikasi TUKAR. */
export async function swapAssignment(fd: FormData) {
  const user = await requireUser();
  const a = await db.assignment.findUnique({ where: { id: s(fd, 'assignmentId') }, include: { servant: true } });
  if (!a) return flash('/jadwal-ibadah', 'err', 'Posisi tidak ditemukan.');
  const page = `/jadwal-ibadah/${a.serviceId}`;
  const raw = s(fd, 'toServantId'), reason = s(fd, 'reason').slice(0, 300);
  const toId = raw === '__empty' ? null : raw;
  const to = toId ? await db.servant.findUnique({ where: { id: toId } }) : null;
  if (toId && !to) return flash(page, 'err', 'Pelayan pengganti tidak ditemukan.');
  if ((a.servantId ?? null) === toId) return flash(page, 'err', 'Pilih pelayan yang berbeda dari petugas saat ini.');
  if (a.servantId && !reason) return flash(page, 'err', 'Catatan alasan pergantian wajib diisi.');

  await db.$transaction([
    db.assignment.update({ where: { id: a.id }, data: { servantId: toId } }),
    db.swapLog.create({ data: { assignmentId: a.id, fromServantId: a.servantId, toServantId: toId, reason, byUserId: user.id } }),
    ...(a.role === 'PEMBICARA' ? [db.service.update({ where: { id: a.serviceId }, data: { speakerId: toId } })] : []),
  ]);
  const view = (await loadView(a.serviceId))!;
  const label = positions(view).find((p) => p.assignmentId === a.id)?.label ?? a.role;
  const nm = (x: { salutation: string; fullName: string } | null) => (x ? [x.salutation, x.fullName].filter(Boolean).join(' ') : 'kosong');
  const type = a.servantId && toId ? 'TUKAR' : 'UBAH';
  await notifyAll(type, `${type === 'TUKAR' ? 'Pergantian pelayan' : toId ? 'Slot diisi' : 'Slot dikosongkan'}: ${sessionTitle(view)}`,
    `${label}: ${nm(a.servant)} → ${nm(to)}.${reason ? ` Alasan: ${reason}.` : ''} Oleh ${user.name}.`);
  refresh();
  return flash(page, 'ok', `${label} diperbarui.${conflictNote(view)}`);
}

export async function changePic(fd: FormData) {
  const user = await requireUser();
  const id = s(fd, 'serviceId'), picId = s(fd, 'picId') || null;
  const v = await loadView(id);
  if (!v) return flash('/jadwal-ibadah', 'err', 'Jadwal tidak ditemukan.');
  if (picId && !(await db.user.findUnique({ where: { id: picId } }))) return flash(`/jadwal-ibadah/${id}`, 'err', 'Akun PIC tidak ditemukan.');
  if (picId === v.picId) return flash(`/jadwal-ibadah/${id}`, 'err', 'PIC tidak berubah.');
  await db.service.update({ where: { id }, data: { picId } });
  const nowName = picId ? (await db.user.findUnique({ where: { id: picId } }))!.name : 'kosong';
  await notifyAll('UBAH', `PIC diganti: ${sessionTitle(v)}`, `${v.picName ?? 'kosong'} → ${nowName}. Oleh ${user.name}.`);
  refresh();
  return flash(`/jadwal-ibadah/${id}`, 'ok', 'PIC Ibadah diperbarui.');
}
