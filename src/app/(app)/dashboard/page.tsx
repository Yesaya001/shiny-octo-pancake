import Link from 'next/link';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { SERVICE_INCLUDE, toView } from '@/lib/schedule-db';
import { SESSION_SHORT, fillStats, fmtLong, fmtShort, fromYmd, mondayOf, monthRange, todayYmd, ymd } from '@/lib/schedule';
import { addDays, fmtRehearsal, wibMonthRange } from '@/lib/setlist';

export default async function Dashboard() {
  const u = await requireUser();
  const today = todayYmd();
  const hourWib = Number(new Date(Date.now() + 7 * 3600e3).toISOString().slice(11, 13));
  const sapa = hourWib < 11 ? 'pagi' : hourWib < 15 ? 'siang' : hourWib < 18 ? 'sore' : 'malam';

  // Minggu terdekat = hari Minggu ini (jika hari ini Minggu) atau Minggu berikutnya.
  const dow = fromYmd(today).getUTCDay();
  const nextSunday = addDays(today, dow === 0 ? 0 : 7 - dow);
  const monday = mondayOf(today), sunday = addDays(monday, 6);
  const month = today.slice(0, 7);
  const mr = monthRange(month);
  const wm = wibMonthRange(month);

  const [sundayRows, weekRows, rehearsals, monthRows, swaps, confirms] = await Promise.all([
    db.service.findMany({ where: { date: fromYmd(nextSunday) }, include: SERVICE_INCLUDE, orderBy: { session: 'asc' } }),
    db.service.findMany({
      where: { date: { gte: fromYmd(monday), lte: fromYmd(sunday) } },
      select: { id: true, slug: true, date: true, session: true },
      orderBy: [{ date: 'asc' }, { session: 'asc' }],
    }),
    db.rehearsal.findMany({
      where: { startsAt: { gte: new Date() } }, include: { service: { select: { session: true, date: true } } },
      orderBy: { startsAt: 'asc' }, take: 4,
    }),
    db.service.findMany({ where: { date: { gte: mr.start, lt: mr.end } }, include: SERVICE_INCLUDE }),
    db.swapLog.count({ where: { createdAt: { gte: wm.start, lt: wm.end } } }),
    db.attendance.count({ where: { kind: 'IBADAH', confirmedAt: { gte: wm.start, lt: wm.end } } }),
  ]);

  const sundayViews = sundayRows.map(toView);
  const monthStats = monthRows.map(toView).map(fillStats);
  const totalSlots = monthStats.reduce((n, x) => n + x.total, 0);
  const filledSlots = monthStats.reduce((n, x) => n + x.filled, 0);
  const pctMonth = totalSlots ? Math.round((filledSlots / totalSlots) * 100) : 0;

  return (
    <div className="space-y-5">
      <section className="rounded-3xl bg-gradient-to-br from-emerald-dark to-emerald p-6">
        <p className="text-xs uppercase tracking-widest text-emerald-50/80">Dashboard</p>
        <h1 className="mt-1 text-2xl font-semibold">Selamat {sapa}, {u.name} 👋</h1>
        <p className="mt-1 text-emerald-50/90">Ringkasan pelayanan minggu ini dan bulan {monthLabelOf(month)}.</p>
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        <section className="rounded-2xl border border-line bg-card p-4 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Jadwal Ibadah Minggu Terdekat</h2>
            <span className="text-xs text-mut">{fmtLong(nextSunday)}</span>
          </div>
          {sundayViews.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {sundayViews.map((v) => {
                const st = fillStats(v);
                const pct = st.total ? Math.round((st.filled / st.total) * 100) : 0;
                return (
                  <Link key={v.id} href={`/jadwal-ibadah/${v.id}`} className="block rounded-xl border border-line p-3 hover:bg-white/5">
                    <div className="flex items-center justify-between">
                      <b>{SESSION_SHORT[v.session] ?? v.session}</b>
                      <span className="text-xs text-mut">pukul {v.time}</span>
                    </div>
                    <div className="mt-1 truncate text-sm text-slate-300">{v.theme || 'Tema belum diisi'}</div>
                    <div className="mt-2 h-2 rounded-full bg-line">
                      <div className={`h-2 rounded-full ${st.missing.length ? 'bg-amber-400' : 'bg-emerald'}`} style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mt-1 text-xs">
                      {st.filled}/{st.total} terisi{' '}
                      {st.missing.length
                        ? <span className="text-amber-200">· kosong: {st.missing.slice(0, 4).join(', ')}{st.missing.length > 4 ? '…' : ''}</span>
                        : <span className="text-emerald">· lengkap ✓</span>}
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-mut">
              Belum ada jadwal untuk Minggu ini. <Link href="/jadwal-ibadah/baru" className="text-emerald hover:underline">Buat jadwal</Link>
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-line bg-card p-4">
          <h2 className="mb-3 font-semibold">Jadwal Latihan Terdekat</h2>
          {rehearsals.length ? (
            <ul className="space-y-3">
              {rehearsals.map((r) => (
                <li key={r.id} className="text-sm">
                  🎶 {fmtRehearsal(r.startsAt)}
                  <div className="text-xs text-mut">{SESSION_SHORT[r.service.session]} · {fmtShort(ymd(r.service.date))}{r.note && ` · ${r.note}`}</div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-mut">Belum ada jadwal latihan yang akan datang. <Link href="/reminder-setlist" className="text-emerald hover:underline">Atur latihan</Link></p>
          )}
        </section>
      </div>

      <section className="rounded-2xl border border-line bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Tautan Cepat Setlist Minggu Ini</h2>
          <Link href="/reminder-setlist" className="text-xs text-emerald hover:underline">Kelola setlist →</Link>
        </div>
        {weekRows.length ? (
          <div className="space-y-2">
            {weekRows.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
                <div className="min-w-0 flex-1">
                  <b className="text-sm">{SESSION_SHORT[s.session] ?? s.session} · {fmtShort(ymd(s.date))}</b>
                  <div className="text-xs text-mut">{s.slug ? 'Setlist sudah dibuat' : 'Setlist belum dibuat'}</div>
                </div>
                {s.slug && <a href={`/setlist/${s.slug}`} target="_blank" rel="noopener noreferrer" className="btn-o text-xs">Buka halaman publik ↗</a>}
                <Link href={`/reminder-setlist?s=${s.id}`} className="btn text-xs">{s.slug ? 'Ubah setlist' : 'Buat setlist'}</Link>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-mut">Tidak ada ibadah minggu ini.</p>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-card p-4">
        <h2 className="mb-3 font-semibold">Statistik Pelayanan Bulan Ini</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Stat label="Ibadah dijadwalkan" value={monthRows.length} />
          <Stat label="Slot terisi" value={`${pctMonth}%`} hint={`${filledSlots}/${totalSlots}`} />
          <Stat label="Slot belum terisi" value={totalSlots - filledSlots} warn={totalSlots - filledSlots > 0} />
          <Stat label="Pergantian pelayan" value={swaps} />
          <Stat label="Konfirmasi hadir" value={confirms} hint="latihan & ibadah" />
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value, hint, warn }: { label: string; value: string | number; hint?: string; warn?: boolean }) {
  return (
    <div className="rounded-xl bg-bg p-3">
      <div className="text-xs text-mut">{label}</div>
      <div className={`mt-1 text-2xl font-semibold ${warn ? 'text-amber-200' : ''}`}>{value}</div>
      {hint && <div className="text-xs text-mut">{hint}</div>}
    </div>
  );
}

const monthLabelOf = (m: string) =>
  new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${m}-01T00:00:00Z`));
