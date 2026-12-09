import Link from 'next/link';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { SESSION_SHORT, buildMatrix, fillStats, fmtShort, monthRange, parseMonth, sundaysOf } from '@/lib/schedule';
import { SERVICE_INCLUDE, toView } from '@/lib/schedule-db';
import MonthNav from '@/components/MonthNav';
import ExportPng from '@/components/ExportPng';
import FileDrop from '@/components/FileDrop';
import { importSchedule } from './actions';

export default async function JadwalBulananPage({ searchParams }: { searchParams: { m?: string; ok?: string; err?: string } }) {
  await requireUser();
  const month = parseMonth(searchParams.m);
  const { start, end } = monthRange(month);
  const rows = await db.service.findMany({ where: { date: { gte: start, lt: end } }, include: SERVICE_INCLUDE, orderBy: [{ date: 'asc' }, { session: 'asc' }] });
  const services = rows.map(toView);
  const mx = buildMatrix(month, services);
  const kosong = services.reduce((n, s) => n + fillStats(s).missing.length, 0);
  const firstSunday = sundaysOf(month)[0] ?? `${month}-01`;
  // kelompok kolom per tanggal untuk header bertingkat
  const groups: { date: string; n: number }[] = [];
  for (const c of mx.cols) { const g = groups[groups.length - 1]; if (g && g.date === c.date) g.n++; else groups.push({ date: c.date, n: 1 }); }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div><h1 className="text-2xl font-semibold">Jadwal Bulanan</h1><p className="text-sm text-mut">{services.length} ibadah terjadwal · {kosong} slot belum terdaftar</p></div>
        <div className="ml-auto flex flex-wrap gap-2">
          <a href={`/jadwal-bulanan/export?m=${month}`} className="btn-o">Export Excel</a>
          <ExportPng matrix={mx} filename={`jadwal-ibadah-${month}.png`} />
          <Link href={`/jadwal-ibadah/baru?date=${firstSunday}`} className="btn">+ Jadwal Baru</Link>
        </div>
      </div>
      <MonthNav base="/jadwal-bulanan" month={month} />
      {searchParams.ok && <p className="rounded-xl bg-emerald/15 px-4 py-2 text-sm text-emerald">{searchParams.ok}</p>}
      {searchParams.err && <p className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300">{searchParams.err}</p>}

      <details className="rounded-2xl border border-line bg-card p-4">
        <summary className="cursor-pointer font-semibold">Import Excel</summary>
        <form action={importSchedule} className="mt-3 flex flex-wrap items-center gap-3">
          <input type="hidden" name="m" value={month} />
          <div className="w-full sm:w-80"><FileDrop name="file" accept=".xlsx,.xls,.csv" required /></div>
          <button className="btn">Import</button>
          <a href="/jadwal-bulanan/template" className="btn-o">Unduh template</a>
          <span className="text-xs text-mut">Satu baris per ibadah (sheet “Data”, sama dengan hasil Export Excel). Jadwal dengan tanggal + sesi yang sudah ada akan diperbarui.</span>
        </form>
      </details>

      <div className="overflow-x-auto rounded-2xl border border-line bg-card">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr>
              <th rowSpan={2} className="sticky left-0 z-10 min-w-[140px] border-b border-r border-line bg-card p-3 text-xs uppercase text-mut">Posisi</th>
              {groups.map((g) => <th key={g.date} colSpan={g.n} className="border-b border-l border-line bg-card px-3 py-2 text-center">{fmtShort(g.date)}</th>)}
            </tr>
            <tr>
              {mx.cols.map((c) => (
                <th key={`${c.date}${c.session}`} className="min-w-[170px] border-b border-l border-line bg-card px-3 py-2 text-xs font-normal text-mut">
                  <div className="flex items-center justify-between gap-2">
                    <span>{SESSION_SHORT[c.session] ?? c.session} · {c.time}</span>
                    {c.id
                      ? <Link href={`/jadwal-ibadah/${c.id}`} className="text-emerald hover:underline">Lihat</Link>
                      : <Link href={`/jadwal-ibadah/baru?date=${c.date}&session=${c.session}`} className="text-violet-300 hover:underline">+ Buat</Link>}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {mx.info.map((r) => (
              <tr key={r.label} className="border-t border-line/60 align-top">
                <th className="sticky left-0 z-10 border-r border-line bg-card px-3 py-2 text-xs font-semibold uppercase text-mut">{r.label}</th>
                {r.cells.map((t, i) => <td key={i} className="border-l border-line/60 px-3 py-2 text-slate-200">{t || <span className="text-line">—</span>}</td>)}
              </tr>
            ))}
            {mx.rows.map((r) => (
              <tr key={r.label} className="border-t border-line/60">
                <th className="sticky left-0 z-10 border-r border-line bg-card px-3 py-2 text-xs font-semibold text-slate-300">{r.label}</th>
                {r.cells.map((t, i) => (
                  <td key={i} className={`border-l border-line/60 px-3 py-2 ${r.conflict[i] ? 'bg-amber-400/15' : ''}`}>
                    {t === null ? <span className="text-line">·</span> : t === '' ? <span className="text-xs text-red-300">— kosong</span> : <>{t}{r.conflict[i] && <span title="Pelayan sama di dua posisi" className="ml-1 text-amber-300">⚠</span>}</>}
                  </td>
                ))}
              </tr>
            ))}
            {!mx.rows.length && <tr><td colSpan={mx.cols.length + 1} className="p-6 text-center text-mut">Belum ada jadwal pada bulan ini. Klik “+ Buat” pada kolom tanggal untuk memulai.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-mut"><span className="text-red-300">— kosong</span> = slot belum terdaftar · <span className="text-amber-300">⚠ latar kuning</span> = pelayan sama di dua posisi pada ibadah yang sama · <span className="text-line">·</span> = posisi tidak ada pada ibadah itu.</p>
    </div>
  );
}
