'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { randomBytes } from 'crypto';
import { mkdir, unlink, writeFile } from 'fs/promises';
import path from 'path';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { notifyAll } from '@/lib/notify';
import { isYmd, sessionTitle } from '@/lib/schedule';
import { loadView } from '@/lib/schedule-db';
import { AUDIO_DIR, AUDIO_EXT, AUDIO_MAX, audioUrl } from '@/lib/audio';
import { BASE_KEYS } from '@/lib/setlist';

const s = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const strs = (fd: FormData, k: string) => fd.getAll(k).map((v) => (typeof v === 'string' ? v.trim() : ''));
const flash = (serviceId: string, k: 'ok' | 'err', msg: string): never =>
  redirect(`/reminder-setlist?s=${serviceId}&${k}=${encodeURIComponent(msg)}`);

/**
 * Simpan jadwal latihan + daftar lagu sebuah ibadah. Setiap ibadah mendapat 1 slug unik untuk link publik.
 * Field berbentuk array paralel (rDate[i], title[i], audio[i], …) sehingga satu baris = satu indeks.
 */
export async function saveSetlist(fd: FormData) {
  const user = await requireUser();
  const serviceId = s(fd, 'serviceId');
  const svc = await db.service.findUnique({ where: { id: serviceId }, include: { songs: true } });
  if (!svc) redirect(`/reminder-setlist?err=${encodeURIComponent('Jadwal tidak ditemukan.')}`);
  const fail = (m: string) => flash(serviceId, 'err', m);

  // ---- jadwal latihan ----
  const rDate = strs(fd, 'rDate'), rTime = strs(fd, 'rTime'), rNote = strs(fd, 'rNote');
  const rehearsals: { startsAt: Date; note: string }[] = [];
  for (let i = 0; i < rDate.length; i++) {
    const d = rDate[i], t = rTime[i];
    if (!d && !t) continue;
    if (!isYmd(d) || !/^\d{2}:\d{2}$/.test(t)) return fail(`Jadwal latihan baris ${i + 1}: tanggal atau jam tidak valid.`);
    const startsAt = new Date(`${d}T${t}:00+07:00`);
    if (Number.isNaN(startsAt.getTime())) return fail(`Jadwal latihan baris ${i + 1} tidak valid.`);
    rehearsals.push({ startsAt, note: (rNote[i] ?? '').slice(0, 200) });
  }

  // ---- daftar lagu ----
  const titles = strs(fd, 'title'), keys = strs(fd, 'baseKey'), yts = strs(fd, 'youtubeUrl');
  const lyr = strs(fd, 'lyrics'), keep = strs(fd, 'keepAudio'), files = fd.getAll('audio');
  const songs: { order: number; title: string; baseKey: string; youtubeUrl: string | null; audioPath: string | null; lyrics: string | null }[] = [];
  const pending: { song: (typeof songs)[number]; file: File; ext: string }[] = [];
  for (let i = 0; i < titles.length; i++) {
    const title = titles[i];
    if (!title) continue; // baris tanpa judul diabaikan
    const key = keys[i] ?? '';
    if (key && !(BASE_KEYS as readonly string[]).includes(key)) return fail(`Nada dasar "${title}" tidak valid.`);
    const yt = yts[i] ?? '';
    if (yt && !/^https?:\/\//.test(yt)) return fail(`Link YouTube "${title}" harus diawali https://`);
    const song = {
      order: songs.length + 1,
      title: title.slice(0, 150),
      baseKey: key,
      youtubeUrl: yt.slice(0, 300) || null,
      audioPath: keep[i] || null,
      lyrics: (lyr[i] ?? '').slice(0, 20000) || null,
    };
    songs.push(song);
    const f = files[i];
    if (typeof f !== 'string' && f.size > 0) {
      const ext = path.extname(f.name).toLowerCase();
      if (!(AUDIO_EXT as readonly string[]).includes(ext)) return fail(`File "${f.name}" harus berformat MP3 atau M4A.`);
      if (f.size > AUDIO_MAX) return fail(`File "${f.name}" melebihi 15 MB.`);
      pending.push({ song, file: f, ext });
    }
  }

  // ---- simpan file audio baru ----
  await mkdir(AUDIO_DIR, { recursive: true });
  for (const p of pending) {
    const name = `${serviceId}-${randomBytes(4).toString('hex')}${p.ext}`;
    await writeFile(path.join(AUDIO_DIR, name), Buffer.from(await p.file.arrayBuffer()));
    p.song.audioPath = audioUrl(name);
  }

  // ---- simpan ke database ----
  const slug = svc.slug ?? `${svc.session.toLowerCase()}-${svc.date.toISOString().slice(0, 10)}-${randomBytes(3).toString('hex')}`;
  await db.$transaction([
    db.service.update({ where: { id: serviceId }, data: { slug } }),
    db.rehearsal.deleteMany({ where: { serviceId } }),
    db.rehearsal.createMany({ data: rehearsals.map((r) => ({ ...r, serviceId })) }),
    db.setlistSong.deleteMany({ where: { serviceId } }),
    db.setlistSong.createMany({ data: songs.map((x) => ({ ...x, serviceId })) }),
  ]);

  // ---- bersihkan file audio lama yang sudah tidak dipakai ----
  const used = new Set(songs.map((x) => x.audioPath).filter(Boolean));
  for (const o of svc.songs) {
    if (o.audioPath && !used.has(o.audioPath)) await unlink(path.join(AUDIO_DIR, path.basename(o.audioPath))).catch(() => {});
  }

  const view = (await loadView(serviceId))!;
  await notifyAll('LATIHAN', `Setlist & latihan diperbarui: ${sessionTitle(view)}`, `${songs.length} lagu, ${rehearsals.length} sesi latihan. Oleh ${user.name}.`);
  revalidatePath('/reminder-setlist');
  revalidatePath('/dashboard');
  revalidatePath('/', 'layout');
  revalidatePath(`/setlist/${slug}`);
  redirect(`/reminder-setlist?s=${serviceId}&ok=${encodeURIComponent('Setlist tersimpan. Link publik siap dibagikan.')}`);
}
