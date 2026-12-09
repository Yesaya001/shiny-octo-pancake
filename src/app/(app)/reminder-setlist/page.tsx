import Link from 'next/link';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { SERVICE_INCLUDE, toView } from '@/lib/schedule-db';
import { SESSION_SHORT, fillStats, fmtLong, fmtShort, fromYmd, positions, todayYmd } from '@/lib/schedule';
import { addDays, buildWaText, wibParts } from '@/lib/setlist';
import { baseUrl } from '@/lib/base-url';
import { waLink } from '@/lib/wa';
import CopyButton from '@/components/CopyButton';
import SetlistForm from './SetlistForm';
import { saveSetlist } from './actions';

export default async function ReminderSetlistPage({ searchParams }: { searchParams: { s?: string; ok?: string; err?: string } }) {
  await requireUser();
  const today = todayYmd();
  const rows = await db.service.findMany({
    where: { date: { gte: fromYmd(addDays(today, -14)) } }, include: SERVICE_INCLUDE,
    orderBy: [{ date: 'asc' }, { session: 'asc' }], take: 60,
  });
  const list = rows.map(toView);
  if (!list.length) {
    return (
      <div className="rounded-2xl border border-line bg-card p-8 text-center">
        <h1 className="text-xl font-semibold">Reminder &amp; Setlist</h1>
        <p className="mt-2 text-sm text-mut">Belum ada jadwal ibadah. Buat jadwal ibadah terlebih dahulu.</p>
        <Link href="/jadwal-ibadah/baru" className="btn mt-4 inline-block">+ Jadwal Baru</Link>
      </div>
    );
  }
  const v = list.find((x) => x.id === searchParams.s) ?? list.find((x) => x.date >= today) ?? list[0];
  const svc = await db.service.findUnique({
    where: { id: v.id },
    include: { rehearsals: { orderBy: { startsAt: 'asc' } }, songs: { orderBy: { order: 'asc' } } },
  });
  if (!svc) return <p className="text-sm text-red-300">Jadwal tidak ditemukan.</p>;

  const st = fillStats(v);
  const url = svc.slug ? `${baseUrl()}/setlist/${svc.slug}` : null;
  const rehearsalInit = svc.rehearsals.length
    ? svc.rehearsals.map((r) => ({ ...wibParts(r.startsAt), note: r.note }))
    : [
        { date: addDays(v.date, -4), time: '18:30', note: 'Latihan rutin' }, // Rabu
        { date: addDays(v.date, -1), time: '16:00', note: 'Latihan rutin' }, // Sabtu
      ];
  const songInit = svc.songs.map((x) => ({ title: x.title, baseKey: x.baseKey, youtubeUrl: x.youtubeUrl ?? '', lyrics: x.lyrics ?? '', audioPath: x.audioPath }));
  const waText = buildWaText({ view: v, rehearsals: svc.rehearsals, url });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Reminder &amp; Setlist</h1>
          <p className="text-sm text-mut">{SESSION_SHORT[v.session]} · {fmtLong(v.date)} · pukul {v.time} WIB</p>
        </div>
        <form method="get" className="ml-auto flex gap-2">
          <select name="s" defaultValue={v.id} className="inp w-auto min-w-64">
            {list.map((x) => <option key={x.id} value={x.id}>{SESSION_SHORT[x.session]} · {fmtShort(x.date)}</option>)}
          </select>
          <button className="btn-o">Pilih</button>
        </form>
      </div>
      {searchParams.ok && <p className="rounded-xl bg-emerald/15 px-4 py-2 text-sm text-emerald">{searchParams.ok}</p>}
      {searchParams.err && <p className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300">{searchParams.err}</p>}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SetlistForm serviceId={v.id} action={saveSetlist} rehearsals={rehearsalInit} songs={songInit} />
        </div>

        <aside className="space-y-5">
          <section className="rounded-2xl border border-line bg-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Pelayan Bertugas</h2>
              <span className={`rounded-full px-2.5 py-0.5 text-xs ${st.missing.length ? 'bg-red-500/20 text-red-300' : 'bg-emerald/20 text-emerald'}`}>{st.filled}/{st.total}</span>
            </div>
            <ul className="max-h-80 space-y-1.5 overflow-y-auto text-sm">
              {positions(v).map((p) => (
                <li key={p.key} className="flex gap-2">
                  <span className="w-28 shrink-0 text-mut">{p.label}</span>
                  <span className="min-w-0">{p.name ?? <span className="text-red-300">belum terisi</span>}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-mut">Daftar ini otomatis dari Jadwal Ibadah. Ubah petugas lewat menu Jadwal Ibadah.</p>
          </section>

          <section className="rounded-2xl border border-line bg-card p-4">
            <h2 className="mb-1 font-semibold">Link Publik Setlist</h2>
            {url ? (
              <>
                <a href={url} target="_blank" rel="noreferrer" className="break-all text-sm text-emerald hover:underline">{url}</a>
                <p className="mt-1 text-xs text-mut">Link ini bisa dibuka tanpa login.</p>
              </>
            ) : (
              <p className="text-sm text-mut">Simpan setlist untuk membuat link publik.</p>
            )}
          </section>

          <section className="rounded-2xl border border-line bg-card p-4">
            <h2 className="mb-2 font-semibold">Pesan WhatsApp</h2>
            <textarea readOnly rows={10} value={waText} className="inp font-mono text-xs" aria-label="Pratinjau teks WhatsApp" />
            <div className="mt-3 flex flex-wrap gap-2">
              <CopyButton text={waText} />
              <a href={waLink('', waText)} target="_blank" rel="noopener noreferrer" className="btn">Kirim ke WhatsApp</a>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
