// Logika murni jadwal ibadah (tanpa akses database) — aman dipakai di server maupun client.
import { SESSIONS } from './constants';

export const SESSION_KEYS = ['KU1', 'KU2', 'KHUSUS'] as const;
export const SESSION_TIME: Record<string, string> = { KU1: '07:00', KU2: '09:30', KHUSUS: '18:00' };
export const SESSION_SHORT: Record<string, string> = { KU1: 'KU 1', KU2: 'KU 2', KHUSUS: 'Khusus' };

export const STOLES = ['Putih', 'Merah', 'Hijau', 'Ungu', 'Merah Muda', 'Hitam'] as const;
export const STOLE_COLOR: Record<string, string> = {
  Putih: '#F8FAFC', Merah: '#EF4444', Hijau: '#22C55E', Ungu: '#8B5CF6', 'Merah Muda': '#F9A8D4', Hitam: '#020617',
};

export const INSTRUMENTS = ['KEYBOARD', 'GUITAR', 'BASS', 'DRUM'] as const;
export const INSTR_LABEL: Record<string, string> = { KEYBOARD: 'Keyboard', GUITAR: 'Guitar', BASS: 'Bass', DRUM: 'Drum/Cajon' };

/** Jumlah slot tetap per peran. Singer & Pemusik dinamis (tombol tambah). */
export const FIXED_SLOTS = { PENYAMBUT: 4, KOLEKTAN: 4 } as const;

const ROLE_ORDER = ['PEMBICARA', 'LITURGIS', 'SINGER', 'PEMUSIK', 'PENYAMBUT', 'KOLEKTAN', 'MULTIMEDIA', 'SOUNDMAN', 'PENATUA'];
const BASE_LABEL: Record<string, string> = {
  PEMBICARA: 'Pembicara', LITURGIS: 'Liturgis', SINGER: 'Singer', PENYAMBUT: 'Penyambut', KOLEKTAN: 'Kolektan',
  MULTIMEDIA: 'Multimedia', SOUNDMAN: 'Soundman', PENATUA: 'Penatua',
};
const NUMBERED = new Set(['SINGER', 'PENYAMBUT', 'KOLEKTAN']);

/** Kode peran di Data Pelayan yang relevan untuk sebuah posisi (dipakai mengurutkan dropdown). */
export const servantRoleFor = (role: string, instrument?: string | null) => (role === 'PEMUSIK' ? instrument ?? 'KEYBOARD' : role);

// ---------- tanggal (disimpan sebagai tengah malam UTC agar tidak bergeser zona waktu) ----------
export const ymd = (d: Date) => d.toISOString().slice(0, 10);
export const fromYmd = (s: string) => new Date(`${s}T00:00:00.000Z`);
export const isYmd = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(fromYmd(s).getTime()) && ymd(fromYmd(s)) === s;
export const todayYmd = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); // WIB
const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('id-ID', { ...o, timeZone: 'UTC' });
export const fmtLong = (s: string) => f({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(fromYmd(s));
export const fmtShort = (s: string) => f({ weekday: 'short', day: 'numeric', month: 'short' }).format(fromYmd(s));
export const fmtDay = (s: string) => f({ day: 'numeric', month: 'short' }).format(fromYmd(s));

// ---------- bulan ----------
export const isMonth = (m: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
export const parseMonth = (m?: string) => (m && isMonth(m) ? m : todayYmd().slice(0, 7));
export const monthRange = (m: string) => {
  const [y, mo] = m.split('-').map(Number);
  return { start: new Date(Date.UTC(y, mo - 1, 1)), end: new Date(Date.UTC(y, mo, 1)) };
};
export const shiftMonth = (m: string, n: number) => {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + n, 1));
  return d.toISOString().slice(0, 7);
};
export const monthLabel = (m: string) => f({ month: 'long', year: 'numeric' }).format(fromYmd(`${m}-01`));
export const sundaysOf = (m: string): string[] => {
  const { start, end } = monthRange(m);
  const out: string[] = [];
  for (let t = start.getTime(); t < end.getTime(); t += 86400e3) if (new Date(t).getUTCDay() === 0) out.push(ymd(new Date(t)));
  return out;
};
export const mondayOf = (s: string) => {
  const d = fromYmd(s), dow = (d.getUTCDay() + 6) % 7; // Senin = 0
  return ymd(new Date(d.getTime() - dow * 86400e3));
};

// ---------- tipe tampilan ----------
export type AView = { id: string; role: string; slot: number; instrument: string | null; servantId: string | null; name: string | null };
export type SView = {
  id: string; date: string; session: string; time: string; theme: string; stole: string | null;
  verse: string; introitus: string; phb: string; note: string; picId: string | null; picName: string | null; assignments: AView[];
};
export type Pos = { key: string; label: string; ord: number; role: string; assignmentId: string | null; servantId: string | null; name: string | null; pic?: boolean };

export const fullLabel = (s: { salutation: string; fullName: string }) => [s.salutation, s.fullName].filter(Boolean).join(' ');
export const sessionTitle = (s: { session: string; date: string }) => `${SESSIONS[s.session as keyof typeof SESSIONS] ?? s.session} · ${fmtLong(s.date)}`;

/** Semua posisi dalam satu ibadah, berurutan, termasuk PIC. */
export function positions(s: SView): Pos[] {
  const out: Pos[] = [];
  const nth: Record<string, number> = {};
  for (const a of [...s.assignments].sort((x, y) => x.slot - y.slot)) {
    const ri = Math.max(ROLE_ORDER.indexOf(a.role), 0);
    let key: string, label: string, ord: number;
    if (a.role === 'PEMUSIK') {
      const inst = a.instrument ?? 'KEYBOARD';
      const n = (nth[inst] = (nth[inst] ?? 0) + 1);
      key = `PEMUSIK:${inst}:${n}`;
      label = (INSTR_LABEL[inst] ?? inst) + (n > 1 ? ` ${n}` : '');
      ord = ri * 1000 + Math.max(INSTRUMENTS.indexOf(inst as never), 0) * 100 + n;
    } else {
      key = `${a.role}:${a.slot}`;
      label = (BASE_LABEL[a.role] ?? a.role) + (NUMBERED.has(a.role) || a.slot > 1 ? ` ${a.slot}` : '');
      ord = ri * 1000 + a.slot;
    }
    out.push({ key, label, ord, role: a.role, assignmentId: a.id, servantId: a.servantId, name: a.name });
  }
  out.push({ key: 'PIC', label: 'PIC Ibadah', ord: 99999, role: 'PIC', assignmentId: null, servantId: null, name: s.picName, pic: true });
  return out.sort((a, b) => a.ord - b.ord);
}

/** Pelayan yang bertugas di lebih dari satu posisi pada ibadah (tanggal + sesi) yang sama → daftar nama posisinya. */
export function findConflicts(s: SView): Map<string, string[]> {
  const by = new Map<string, string[]>();
  for (const p of positions(s)) if (p.servantId) by.set(p.servantId, [...(by.get(p.servantId) ?? []), p.label]);
  for (const [k, v] of [...by]) if (v.length < 2) by.delete(k);
  return by;
}

export function fillStats(s: SView) {
  const ps = positions(s);
  const filled = ps.filter((p) => p.name).length;
  return { total: ps.length, filled, missing: ps.filter((p) => !p.name).map((p) => p.label) };
}

// ---------- matriks bulanan ----------
export type Matrix = {
  title: string;
  cols: { date: string; session: string; time: string; id: string | null }[];
  info: { label: string; cells: string[] }[];
  /** cells: null = posisi tidak ada di ibadah tsb, '' = slot kosong */
  rows: { label: string; cells: (string | null)[]; conflict: boolean[] }[];
};

export function buildMatrix(month: string, services: SView[]): Matrix {
  const map = new Map<string, SView>();
  for (const s of services) map.set(`${s.date}|${s.session}`, s);
  const keys = new Set(map.keys());
  for (const d of sundaysOf(month)) for (const ss of ['KU1', 'KU2']) keys.add(`${d}|${ss}`);
  const sorted = [...keys].sort((a, b) => {
    const [da, sa] = a.split('|'), [db, sb] = b.split('|');
    return da === db ? SESSION_KEYS.indexOf(sa as never) - SESSION_KEYS.indexOf(sb as never) : da < db ? -1 : 1;
  });
  const svcs = sorted.map((k) => map.get(k) ?? null);
  const cols = sorted.map((k, i) => {
    const [date, session] = k.split('|');
    return { date, session, time: svcs[i]?.time ?? SESSION_TIME[session] ?? '', id: svcs[i]?.id ?? null };
  });
  const pos = svcs.map((s) => (s ? positions(s) : []));
  const conf = svcs.map((s) => (s ? findConflicts(s) : new Map<string, string[]>()));
  const labels = new Map<string, { label: string; ord: number }>();
  for (const ps of pos) for (const p of ps) if (!labels.has(p.key)) labels.set(p.key, { label: p.label, ord: p.ord });
  const rows = [...labels].sort((a, b) => a[1].ord - b[1].ord).map(([key, v]) => ({
    label: v.label,
    cells: pos.map((ps) => { const p = ps.find((x) => x.key === key); return p ? p.name ?? '' : null; }),
    conflict: pos.map((ps, i) => { const p = ps.find((x) => x.key === key); return !!(p?.servantId && conf[i].has(p.servantId)); }),
  }));
  const info = [
    { label: 'Jam', cells: svcs.map((s, i) => s?.time ?? cols[i].time) },
    { label: 'Tema', cells: svcs.map((s) => s?.theme ?? '') },
    { label: 'Warna Stola', cells: svcs.map((s) => s?.stole ?? '') },
    { label: 'Ayat Referensi', cells: svcs.map((s) => s?.verse ?? '') },
    { label: 'Introitus', cells: svcs.map((s) => s?.introitus ?? '') },
    { label: 'PHB', cells: svcs.map((s) => s?.phb ?? '') },
  ];
  return { title: `Jadwal Ibadah ${monthLabel(month)}`, cols, info, rows };
}

// ---------- nilai awal form ----------
export type FormInit = {
  id?: string; date: string; session: string; time: string; theme: string; stole: string; verse: string; introitus: string; phb: string; note: string;
  picId: string; pembicara: string; liturgis: string; multimedia: string; soundman: string; penatua: string;
  singers: string[]; pemusik: { inst: string; id: string }[]; penyambut: string[]; kolektan: string[];
};

export function formInit(s: SView | null, pre: { date?: string; session?: string } = {}): FormInit {
  const of = (role: string) => (s?.assignments ?? []).filter((a) => a.role === role).sort((a, b) => a.slot - b.slot);
  const one = (role: string) => of(role)[0]?.servantId ?? '';
  const session = s?.session ?? ((SESSION_KEYS as readonly string[]).includes(pre.session ?? '') ? pre.session! : 'KU1');
  const slots = (role: string, n: number) => {
    const out = Array(n).fill('');
    for (const a of of(role)) if (a.slot >= 1 && a.slot <= n) out[a.slot - 1] = a.servantId ?? '';
    return out as string[];
  };
  const pm = of('PEMUSIK').map((a) => ({ inst: a.instrument ?? 'KEYBOARD', id: a.servantId ?? '' }));
  return {
    id: s?.id, date: s?.date ?? (pre.date && isYmd(pre.date) ? pre.date : ''), session, time: s?.time ?? SESSION_TIME[session],
    theme: s?.theme ?? '', stole: s?.stole ?? '', verse: s?.verse ?? '', introitus: s?.introitus ?? '', phb: s?.phb ?? '', note: s?.note ?? '',
    picId: s?.picId ?? '', pembicara: one('PEMBICARA'), liturgis: one('LITURGIS'), multimedia: one('MULTIMEDIA'), soundman: one('SOUNDMAN'), penatua: one('PENATUA'),
    singers: of('SINGER').length ? of('SINGER').map((a) => a.servantId ?? '') : [''],
    pemusik: pm.length ? pm : INSTRUMENTS.map((inst) => ({ inst, id: '' })),
    penyambut: slots('PENYAMBUT', FIXED_SLOTS.PENYAMBUT), kolektan: slots('KOLEKTAN', FIXED_SLOTS.KOLEKTAN),
  };
}
