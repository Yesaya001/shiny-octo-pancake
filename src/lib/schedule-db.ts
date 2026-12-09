// Akses database untuk modul jadwal (server only).
import type { Prisma } from '@prisma/client';
import { db } from './db';
import {
  FIXED_SLOTS, INSTRUMENTS, SESSION_KEYS, SESSION_TIME, findConflicts, fromYmd, fullLabel, isYmd,
  type SView,
} from './schedule';

export const SERVICE_INCLUDE = { assignments: { include: { servant: true } }, pic: true } satisfies Prisma.ServiceInclude;
export type ServiceRow = Prisma.ServiceGetPayload<{ include: typeof SERVICE_INCLUDE }>;

export function toView(r: ServiceRow): SView {
  return {
    id: r.id, date: r.date.toISOString().slice(0, 10), session: r.session, time: r.time, theme: r.theme, stole: r.stole,
    verse: r.verse, introitus: r.introitus, phb: r.phb, note: r.note, picId: r.picId, picName: r.pic?.name ?? null,
    assignments: r.assignments.map((a) => ({
      id: a.id, role: a.role, slot: a.slot, instrument: a.instrument, servantId: a.servantId, name: a.servant ? fullLabel(a.servant) : null,
    })),
  };
}
export async function loadView(id: string): Promise<SView | null> {
  const r = await db.service.findUnique({ where: { id }, include: SERVICE_INCLUDE });
  return r ? toView(r) : null;
}

/** Teks peringatan bentrok untuk pesan setelah simpan / tukar. Kosong bila tidak ada bentrok. */
export function conflictNote(v: SView): string {
  const names = new Map<string, string>();
  for (const a of v.assignments) if (a.servantId && a.name) names.set(a.servantId, a.name);
  const parts = [...findConflicts(v)].map(([id, pos]) => `${names.get(id) ?? '?'} (${pos.join(' & ')})`);
  return parts.length ? ` ⚠ Bentrok: ${parts.join('; ')}.` : '';
}

// ---------- tulis jadwal ----------
export type Desired = { role: string; slot: number; instrument: string | null; servantId: string | null };
export type ServiceInput = {
  date: Date; session: string; time: string; theme: string; stole: string | null; verse: string; introitus: string; phb: string; note: string;
  picId: string | null; assignments: Desired[];
};

/** Buat atau perbarui satu jadwal beserta seluruh slot penugasannya. Slot yang tidak ada lagi di `assignments` dihapus. */
export async function writeService(input: ServiceInput, id?: string): Promise<string> {
  const { assignments, ...rest } = input;
  const speakerId = assignments.find((a) => a.role === 'PEMBICARA')?.servantId ?? null;
  const data = { ...rest, speakerId };
  return db.$transaction(async (tx) => {
    if (!id) {
      const c = await tx.service.create({ data: { ...data, assignments: { create: assignments } } });
      return c.id;
    }
    await tx.service.update({ where: { id }, data });
    const old = await tx.assignment.findMany({ where: { serviceId: id } });
    const keep = new Set<string>();
    for (const d of assignments) {
      const hit = old.find((o) => o.role === d.role && o.slot === d.slot);
      if (hit) {
        keep.add(hit.id);
        await tx.assignment.update({ where: { id: hit.id }, data: { instrument: d.instrument, servantId: d.servantId } });
      } else {
        await tx.assignment.create({ data: { ...d, serviceId: id } });
      }
    }
    const drop = old.filter((o) => !keep.has(o.id)).map((o) => o.id);
    if (drop.length) await tx.assignment.deleteMany({ where: { id: { in: drop } } });
    return id;
  });
}

/** Pastikan slot tetap tersedia (Penyambut 4, Kolektan 4, dst.) lalu isi dari daftar nama. */
export function buildAssignments(v: {
  pembicara: string | null; liturgis: string | null; multimedia: string | null; soundman: string | null; penatua: string | null;
  singers: (string | null)[]; pemusik: { inst: string; id: string | null }[]; penyambut: (string | null)[]; kolektan: (string | null)[];
}): Desired[] {
  const out: Desired[] = [];
  const one = (role: string, id: string | null) => out.push({ role, slot: 1, instrument: null, servantId: id || null });
  one('PEMBICARA', v.pembicara); one('LITURGIS', v.liturgis);
  const singers = v.singers.length ? v.singers : [null];
  singers.forEach((id, i) => out.push({ role: 'SINGER', slot: i + 1, instrument: null, servantId: id || null }));
  const pm = v.pemusik.filter((p) => (INSTRUMENTS as readonly string[]).includes(p.inst));
  pm.forEach((p, i) => out.push({ role: 'PEMUSIK', slot: i + 1, instrument: p.inst, servantId: p.id || null }));
  for (const role of ['PENYAMBUT', 'KOLEKTAN'] as const) {
    const list = role === 'PENYAMBUT' ? v.penyambut : v.kolektan;
    for (let i = 0; i < FIXED_SLOTS[role]; i++) out.push({ role, slot: i + 1, instrument: null, servantId: list[i] || null });
  }
  one('MULTIMEDIA', v.multimedia); one('SOUNDMAN', v.soundman); one('PENATUA', v.penatua);
  return out;
}

// ---------- baca form ----------
export function parseServiceForm(fd: FormData): { error: string } | { input: ServiceInput } {
  const g = (k: string) => String(fd.get(k) ?? '').trim();
  const all = (k: string) => fd.getAll(k).map((x) => String(x).trim());
  const date = g('date'), session = g('session');
  if (!isYmd(date)) return { error: 'Tanggal ibadah wajib diisi dengan benar.' };
  if (!(SESSION_KEYS as readonly string[]).includes(session)) return { error: 'Pilihan kebaktian tidak valid.' };
  const time = /^\d{2}:\d{2}$/.test(g('time')) ? g('time') : SESSION_TIME[session];
  const assignments = buildAssignments({
    pembicara: all('PEMBICARA')[0] || null, liturgis: all('LITURGIS')[0] || null, multimedia: all('MULTIMEDIA')[0] || null,
    soundman: all('SOUNDMAN')[0] || null, penatua: all('PENATUA')[0] || null,
    singers: all('SINGER'), penyambut: all('PENYAMBUT'), kolektan: all('KOLEKTAN'),
    pemusik: all('pm_inst').map((inst, i) => ({ inst, id: all('pm_id')[i] || null })),
  });
  return {
    input: {
      date: fromYmd(date), session, time, theme: g('theme').slice(0, 200), stole: g('stole').slice(0, 30) || null,
      verse: g('verse').slice(0, 200), introitus: g('introitus').slice(0, 300), phb: g('phb').slice(0, 300), note: g('note').slice(0, 1000),
      picId: g('picId') || null, assignments,
    },
  };
}

/** Pastikan semua id pelayan / PIC di input benar-benar ada. */
export async function checkRefs(input: ServiceInput): Promise<string | null> {
  const ids = [...new Set(input.assignments.map((a) => a.servantId).filter((x): x is string => !!x))];
  if (ids.length && (await db.servant.count({ where: { id: { in: ids } } })) !== ids.length) return 'Ada pelayan yang tidak ditemukan. Muat ulang halaman lalu coba lagi.';
  if (input.picId && !(await db.user.findUnique({ where: { id: input.picId } }))) return 'PIC Ibadah tidak ditemukan.';
  return null;
}

// ---------- data pendukung form ----------
export type ServantOpt = { id: string; label: string; roles: string[]; active: boolean };

/** Pelayan aktif + pelayan yang sedang tertugas (walau sudah nonaktif) supaya nilai lama tetap tampil. */
export async function loadServantOptions(extraIds: string[] = []): Promise<ServantOpt[]> {
  const rows = await db.servant.findMany({
    where: { OR: [{ active: true }, ...(extraIds.length ? [{ id: { in: extraIds } }] : [])] },
    include: { roles: true }, orderBy: { fullName: 'asc' },
  });
  return rows.map((s) => ({ id: s.id, label: fullLabel(s), roles: s.roles.map((r) => r.role), active: s.active }));
}
export const loadPicOptions = async (currentId?: string | null) =>
  db.user.findMany({
    where: { OR: [{ active: true }, ...(currentId ? [{ id: currentId }] : [])] },
    orderBy: { name: 'asc' }, select: { id: true, name: true },
  });

/** Kunci "tanggal|sesi" yang sudah dipakai, untuk mencegah jadwal ganda. */
export async function takenKeys(exceptId?: string): Promise<string[]> {
  const rows = await db.service.findMany({ where: exceptId ? { id: { not: exceptId } } : {}, select: { date: true, session: true } });
  return rows.map((r) => `${r.date.toISOString().slice(0, 10)}|${r.session}`);
}

