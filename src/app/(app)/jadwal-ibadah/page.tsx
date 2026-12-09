import { Fragment } from 'react';
import Link from 'next/link';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { SESSIONS } from '@/lib/constants';
import { STOLE_COLOR, fillStats, findConflicts, fmtDay, fmtShort, mondayOf, monthRange, parseMonth, positions, shiftMonth } from '@/lib/schedule';
import { SERVICE_INCLUDE, toView } from '@/lib/schedule-db';
import MonthNav from '@/components/MonthNav';
import DeleteButton from '@/components/DeleteButton';

export default async function JadwalIbadahPage({ searchParams }: { searchParams: { m?: string; ok?: string; err?: string } }) {
  await requireUser();
  const month = parseMonth(searchParams.m);
  const { start, end } = monthRange(month);
  const rows = await db.service.findMany({
    where: { date: { gte: start, lt: end } }, include: SERVICE_INCLUDE,
    orderBy: [{ date: 'asc' }, { session: 'asc' }],
  });
  const list = rows.map(toView);
  // kelompokkan per minggu (Senin–Minggu)
  const weeks = new Map<string, typeof list>();
  for (const s of list) { const k = mondayOf(s.date); weeks.set(k, [...(weeks.get(k) ?? []), s]); }
  const kosong = list.reduce((n, s) => n + fillStats(s).missing.length, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div><h1 className="text-2xl font-semibold">Jadwal Ibadah</h1><p className="text-sm text-mut">{list.length} ibadah · {kosong} slot belum terdaftar</p></div>
        <div className="ml-auto flex gap-2">
          <Link href={`/jadwal-bulanan?m=${month}`} className="btn-o">Lihat matriks bulanan</Link>
          <Link href="/jadwal-ibadah/baru" className="btn">+ Jadwal Baru</Link>
        </div>
      </div>
      <MonthNav base="/jadwal-ibadah" month={month} />
      {searchParams.ok && <p className="rounded-xl bg-emerald/15 px-4 py-2 text-sm text-emerald">{searchParams.ok}</p>}
      {searchParams.err && <p className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300">{searchParams.err}</p>}

      <div className="overflow-x-auto rounded-2xl border border-line bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-xs uppercase text-mut">
            <tr><th className="p-3">Tanggal</th><th className="p-3">Tema & Warna Stola</th><th className="p-3">Pembicara</th><th className="p-3">Petugas</th><th className="p-3">Slot belum terdaftar</th><th className="p-3" /></tr>
          </thead>
          <tbody>
            {[...weeks].map(([monday, items]) => (
              <Fragment key={monday}>
                <tr className="bg-white/[0.03]">
                  <td colSpan={6} className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-violet-200">
                    Pekan {fmtDay(monday)} – {fmtDay(new Date(new Date(`${monday}T00:00:00Z`).getTime() + 6 * 86400e3).toISOString().slice(0, 10))}
                  </td>
                </tr>
                {items.map((s) => {
                  const st = fillStats(s), conf = findConflicts(s);
                  const pembicara = positions(s).find((p) => p.role === 'PEMBICARA')?.name;
                  return (
                    <tr key={s.id} className="border-b border-line/60 align-top">
                      <td className="p-3"><b>{fmtShort(s.date)}</b><div className="text-xs text-mut">{SESSIONS[s.session as keyof typeof SESSIONS] ?? s.session} · {s.time}</div></td>
                      <td className="p-3">
                        <div>{s.theme || <span className="text-mut">—</span>}</div>
                        {s.stole && <span className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-300"><i className="inline-block h-2.5 w-2.5 rounded-full border border-slate-500" style={{ background: STOLE_COLOR[s.stole] ?? '#64748B' }} />Stola {s.stole}</span>}
                      </td>
                      <td className="p-3">{pembicara ?? <span className="text-red-300">Belum terdaftar</span>}</td>
                      <td className="p-3">{st.filled}<span className="text-mut"> / {st.total}</span></td>
                      <td className="p-3">
                        {st.missing.length
                          ? <span title={st.missing.join(', ')} className="rounded-full bg-red-500/20 px-2 py-0.5 text-xs text-red-300">{st.missing.length} slot kosong</span>
                          : <span className="rounded-full bg-emerald/20 px-2 py-0.5 text-xs text-emerald">Lengkap</span>}
                        {conf.size > 0 && <span className="ml-1 rounded-full bg-amber-400/20 px-2 py-0.5 text-xs text-amber-200" title="Pelayan yang sama di dua posisi">⚠ {conf.size} bentrok</span>}
                      </td>
                      <td className="p-3"><div className="flex justify-end gap-2">
                        <Link href={`/jadwal-ibadah/${s.id}`} className="btn-o">Lihat</Link>
                        <Link href={`/jadwal-ibadah/${s.id}/ubah`} className="btn-o">Ubah</Link>
                        <DeleteButton id={s.id} label={`${SESSIONS[s.session as keyof typeof SESSIONS] ?? s.session} ${fmtShort(s.date)}`} small />
                      </div></td>
                    </tr>
                  );
                })}
              </Fragment>
            ))}
            {!list.length && <tr><td colSpan={6} className="p-8 text-center text-mut">Belum ada jadwal bulan ini. <Link href="/jadwal-ibadah/baru" className="text-emerald hover:underline">Buat jadwal baru</Link> atau <Link href={`/jadwal-ibadah?m=${shiftMonth(month, 1)}`} className="text-emerald hover:underline">lihat bulan berikutnya</Link>.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
