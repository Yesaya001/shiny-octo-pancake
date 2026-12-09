import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { SESSIONS } from '@/lib/constants';
import { SERVICE_INCLUDE, toView } from '@/lib/schedule-db';
import { fillStats, fmtLong, positions } from '@/lib/schedule';
import { fmtRehearsal, youtubeId } from '@/lib/setlist';
import SongPlayer, { type SongView } from './SongPlayer';
import { confirmAttendance, requestSubstitute } from './actions';

export default async function PublicSetlist({ params, searchParams }: { params: { slug: string }; searchParams: { ok?: string; err?: string } }) {
  const svc = await db.service.findUnique({
    where: { slug: params.slug },
    include: {
      ...SERVICE_INCLUDE,
      rehearsals: { orderBy: { startsAt: 'asc' } },
      songs: { orderBy: { order: 'asc' } },
      attendance: true,
    },
  });
  if (!svc) notFound();
  const v = toView(svc);
  const title = SESSIONS[v.session as keyof typeof SESSIONS] ?? v.session;
  const st = fillStats(v);
  const ps = positions(v);

  // Satu kartu per pelayan (walau bertugas di beberapa posisi).
  const people = new Map<string, { id: string; name: string; roles: string[] }>();
  for (const p of ps) {
    if (!p.servantId || !p.name) continue;
    const cur = people.get(p.servantId) ?? { id: p.servantId, name: p.name, roles: [] };
    cur.roles.push(p.label);
    people.set(p.servantId, cur);
  }
  const kinds = new Map<string, Set<string>>();
  for (const a of svc.attendance) kinds.set(a.servantId, (kinds.get(a.servantId) ?? new Set<string>()).add(a.kind));

  const songs: SongView[] = svc.songs.map((x) => ({
    order: x.order, title: x.title, baseKey: x.baseKey, youtubeRaw: x.youtubeUrl,
    youtubeId: youtubeId(x.youtubeUrl), audioSrc: x.audioPath, lyrics: x.lyrics,
  }));
  const info = [['Ayat referensi', v.verse], ['Introitus', v.introitus], ['Petunjuk Hidup Baru', v.phb]].filter(([, x]) => x);

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4 pb-12">
      <section className="rounded-3xl bg-gradient-to-br from-emerald-dark to-emerald p-5">
        <p className="text-xs uppercase tracking-widest text-emerald-50/80">Setlist Ibadah · GKT Jemaat Sinai Batu</p>
        <h1 className="mt-1 text-2xl font-semibold leading-tight">{title}</h1>
        <p className="mt-1 text-emerald-50/90">{fmtLong(v.date)} · pukul {v.time} WIB</p>
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          {v.theme && <span className="rounded-full bg-black/20 px-3 py-1">Tema: {v.theme}</span>}
          {v.stole && <span className="rounded-full bg-black/20 px-3 py-1">Stola {v.stole}</span>}
        </div>
        {info.length > 0 && (
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            {info.map(([k, x]) => <div key={k}><dt className="text-xs text-emerald-50/70">{k}</dt><dd>{x}</dd></div>)}
          </dl>
        )}
      </section>

      {(searchParams.ok || searchParams.err) && (
        <p className={`rounded-xl px-4 py-3 text-sm ${searchParams.err ? 'bg-red-500/10 text-red-300' : 'bg-emerald/15 text-emerald'}`}>{searchParams.ok ?? searchParams.err}</p>
      )}

      <section className="rounded-2xl border border-line bg-card p-4">
        <h2 className="mb-2 font-semibold">Jadwal Latihan</h2>
        {svc.rehearsals.length ? (
          <ul className="space-y-1.5 text-sm">
            {svc.rehearsals.map((r) => (
              <li key={r.id}>🎶 {fmtRehearsal(r.startsAt)}{r.note && <span className="text-mut"> · {r.note}</span>}</li>
            ))}
          </ul>
        ) : <p className="text-sm text-mut">Jadwal latihan belum ditetapkan.</p>}
      </section>

      <section className="space-y-3">
        <h2 className="px-1 font-semibold">Daftar Lagu</h2>
        {songs.length ? songs.map((s) => <SongPlayer key={s.order} song={s} />)
          : <p className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-mut">Setlist belum diisi.</p>}
      </section>

      <section className="rounded-2xl border border-line bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Pelayan Bertugas</h2>
          <span className={`rounded-full px-2.5 py-0.5 text-xs ${st.missing.length ? 'bg-amber-400/20 text-amber-200' : 'bg-emerald/20 text-emerald'}`}>{st.filled}/{st.total} terisi</span>
        </div>

        {people.size === 0 && <p className="text-sm text-mut">Belum ada pelayan yang ditetapkan.</p>}
        <ul className="space-y-3">
          {[...people.values()].map((p) => {
            const k = kinds.get(p.id) ?? new Set<string>();
            const confirmed = k.has('LATIHAN') && k.has('IBADAH');
            return (
              <li key={p.id} className="rounded-xl border border-line/70 p-3">
                <div className="flex flex-wrap items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{p.name}</div>
                    <div className="text-xs text-mut">{p.roles.join(' · ')}</div>
                  </div>
                  {confirmed && <span className="rounded-full bg-emerald/20 px-2.5 py-0.5 text-xs text-emerald">✓ Hadir latihan &amp; ibadah</span>}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {!confirmed && (
                    <form action={confirmAttendance}>
                      <input type="hidden" name="slug" value={params.slug} />
                      <input type="hidden" name="servantId" value={p.id} />
                      <button className="btn text-xs">Hadir Latihan &amp; Ibadah</button>
                    </form>
                  )}
                  <details className="min-w-0 flex-1">
                    <summary className="btn-o inline-block cursor-pointer list-none text-xs">Ajukan Pengganti</summary>
                    <form action={requestSubstitute} className="mt-2 space-y-2">
                      <input type="hidden" name="slug" value={params.slug} />
                      <input type="hidden" name="servantId" value={p.id} />
                      <textarea name="reason" required maxLength={300} rows={2} className="inp" placeholder="Alasan berhalangan hadir" />
                      <button className="btn-o w-full text-xs">Kirim permintaan pengganti</button>
                    </form>
                  </details>
                </div>
              </li>
            );
          })}
        </ul>

        {st.missing.length > 0 && (
          <p className="mt-3 text-xs text-amber-200">Posisi yang masih dicari: {st.missing.join(', ')}.</p>
        )}
        {ps.some((p) => p.pic && p.name) && (
          <p className="mt-3 text-xs text-mut">PIC Ibadah: {ps.find((p) => p.pic)?.name}</p>
        )}
      </section>
      <p className="text-center text-xs text-mut">Koordinasi Pelayan · GKT Jemaat Sinai Batu</p>
    </main>
  );
}
