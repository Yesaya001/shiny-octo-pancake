// Impor jadwal dari Excel/CSV (format sheet "Data" pada hasil export / template).
import { db } from './db';
import { INSTRUMENTS, SESSION_TIME, STOLES, fromYmd, fullLabel, isYmd } from './schedule';
import { buildAssignments, checkRefs, writeService } from './schedule-db';

const SAPAAN = new Set(['bp', 'ibu', 'sdra', 'sdri', 'pdt', 'ev', 'ls', 'pnt']);
export const normName = (x: string) => {
  const w = x.toLowerCase().replace(/[.,]/g, ' ').split(/\s+/).filter(Boolean);
  while (w.length > 1 && SAPAAN.has(w[0])) w.shift();
  return w.join(' ');
};
const cell = (row: Record<string, unknown>, ...keys: string[]) => {
  for (const k of Object.keys(row)) if (keys.includes(k.trim().toLowerCase())) return row[k];
  return '';
};
const str = (v: unknown) => String(v ?? '').trim();

export function parseDate(v: unknown): string | null {
  if (typeof v === 'number' && v > 59) return new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400e3).toISOString().slice(0, 10);
  const t = str(v);
  if (isYmd(t)) return t;
  const m = t.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) { const d = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; return isYmd(d) ? d : null; }
  return null;
}
export function parseSession(v: unknown): string | null {
  const t = str(v).toLowerCase().replace(/\s+/g, '');
  if (!t) return null;
  if (t.includes('khusus')) return 'KHUSUS';
  if (/(2|ii)$/.test(t)) return 'KU2';
  if (/(1|i)$/.test(t)) return 'KU1';
  return null;
}
function parseTime(v: unknown, fallback: string): string {
  if (typeof v === 'number' && v >= 0 && v < 1) {
    const mins = Math.round(v * 24 * 60);
    return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
  }
  const m = str(v).match(/^(\d{1,2})[:.](\d{2})/);
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : fallback;
}

export type ImportResult = { created: number; updated: number; problems: string[]; firstMonth: string | null };

export async function importScheduleRows(rows: Record<string, unknown>[]): Promise<ImportResult> {
  const [servants, users] = await Promise.all([db.servant.findMany(), db.user.findMany({ where: { active: true } })]);
  const byName = new Map<string, string>();
  for (const s of servants) { byName.set(normName(s.fullName), s.id); byName.set(normName(fullLabel(s)), s.id); }
  const userBy = new Map<string, string>();
  for (const u of users) { userBy.set(normName(u.name), u.id); userBy.set(u.username.toLowerCase(), u.id); }

  const res: ImportResult = { created: 0, updated: 0, problems: [], firstMonth: null };
  for (const [i, r] of rows.entries()) {
    const no = i + 2; // baris Excel (baris 1 = judul kolom)
    const date = parseDate(cell(r, 'tanggal')), session = parseSession(cell(r, 'sesi', 'kebaktian'));
    if (!str(cell(r, 'tanggal')) && !str(cell(r, 'sesi'))) continue; // baris kosong
    if (!date) { res.problems.push(`Baris ${no}: tanggal tidak valid.`); continue; }
    if (!session) { res.problems.push(`Baris ${no}: sesi harus KU1, KU2, atau KHUSUS.`); continue; }

    const ids = (v: unknown) => str(v).split(/[,;\n]/).map((x) => x.trim()).filter(Boolean).map((n) => {
      const id = byName.get(normName(n));
      if (!id) res.problems.push(`Baris ${no}: pelayan "${n}" tidak ada di Data Pelayan.`);
      return id ?? null;
    }).filter((x): x is string => !!x);
    const first = (v: unknown) => ids(v)[0] ?? null;

    const pemusik = INSTRUMENTS.flatMap((inst): { inst: string; id: string | null }[] => {
      const l = ids(cell(r, inst.toLowerCase(), inst === 'DRUM' ? 'drum/cajon' : inst.toLowerCase()));
      return l.length ? l.map((id) => ({ inst: inst as string, id })) : [{ inst, id: null }];
    });
    const stoleRaw = str(cell(r, 'warna stola', 'stola'));
    const stole = STOLES.find((x) => x.toLowerCase() === stoleRaw.toLowerCase()) ?? (stoleRaw || null);
    const picRaw = str(cell(r, 'pic', 'pic ibadah'));
    const existing = await db.service.findUnique({ where: { date_session: { date: fromYmd(date), session } } });
    const picId = picRaw ? userBy.get(normName(picRaw)) ?? userBy.get(picRaw.toLowerCase()) ?? null : existing?.picId ?? null;
    if (picRaw && !picId) res.problems.push(`Baris ${no}: PIC "${picRaw}" tidak ditemukan; dibiarkan kosong.`);

    const input = {
      date: fromYmd(date), session, time: parseTime(cell(r, 'jam'), SESSION_TIME[session]),
      theme: str(cell(r, 'tema')).slice(0, 200), stole, verse: str(cell(r, 'ayat', 'ayat referensi')).slice(0, 200),
      introitus: str(cell(r, 'introitus')).slice(0, 300), phb: str(cell(r, 'phb')).slice(0, 300), note: str(cell(r, 'keterangan')).slice(0, 1000), picId,
      assignments: buildAssignments({
        pembicara: first(cell(r, 'pembicara')), liturgis: first(cell(r, 'liturgis')), singers: ids(cell(r, 'singer')), pemusik,
        penyambut: ids(cell(r, 'penyambut')), kolektan: ids(cell(r, 'kolektan')),
        multimedia: first(cell(r, 'multimedia')), soundman: first(cell(r, 'soundman')), penatua: first(cell(r, 'penatua')),
      }),
    };
    const refErr = await checkRefs(input);
    if (refErr) { res.problems.push(`Baris ${no}: ${refErr}`); continue; }
    await writeService(input, existing?.id);
    if (existing) res.updated++; else res.created++;
    res.firstMonth ??= date.slice(0, 7);
  }
  return res;
}
