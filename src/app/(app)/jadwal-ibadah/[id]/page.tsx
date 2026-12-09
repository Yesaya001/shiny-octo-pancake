import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { SESSIONS } from '@/lib/constants';
import { STOLE_COLOR, fillStats, findConflicts, fmtLong, fullLabel, positions, servantRoleFor } from '@/lib/schedule';
import { loadPicOptions, loadServantOptions, loadView } from '@/lib/schedule-db';
import { waLink } from '@/lib/wa';
import ServantOptions from '@/components/ServantOptions';
import DeleteButton from '@/components/DeleteButton';
import { changePic, swapAssignment } from '../actions';

const when = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });

export default async function ServiceDetail({ params, searchParams }: { params: { id: string }; searchParams: { ok?: string; err?: string } }) {
  await requireUser();
  const v = await loadView(params.id);
  if (!v) notFound();
  const pos = positions(v), conf = findConflicts(v), stats = fillStats(v);
  const used = v.assignments.map((a) => a.servantId).filter((x): x is string => !!x);
  const [servants, pics, logs, servantRows] = await Promise.all([
    loadServantOptions(used), loadPicOptions(v.picId),
    db.swapLog.findMany({ where: { assignment: { serviceId: v.id } }, include: { byUser: true, assignment: true }, orderBy: { createdAt: 'desc' }, take: 30 }),
    db.servant.findMany({ select: { id: true, salutation: true, fullName: true, whatsapp: true } }),
  ]);
  const byId = new Map(servantRows.map((s) => [s.id, s]));
  const nm = (id: string | null) => (id && byId.get(id) ? fullLabel(byId.get(id)!) : 'kosong');
  const labelOf = new Map(pos.map((p) => [p.assignmentId, p.label]));
  const title = SESSIONS[v.session as keyof typeof SESSIONS] ?? v.session;
  const info: [string, string][] = [['Ayat referensi', v.verse], ['Introitus', v.introitus], ['Petunjuk Hidup Baru', v.phb], ['Keterangan', v.note]];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div><h1 className="text-2xl font-semibold">{title}</h1><p className="text-sm text-mut">{fmtLong(v.date)} · pukul {v.time} WIB</p></div>
        <div className="ml-auto flex flex-wrap gap-2">
          <Link href="/jadwal-ibadah" className="btn-o">Kembali</Link>
          <Link href={`/jadwal-ibadah/${v.id}/ubah`} className="btn">Ubah</Link>
          <DeleteButton id={v.id} label={`${title} ${fmtLong(v.date)}`} />
        </div>
      </div>
      {searchParams.ok && <p className="rounded-xl bg-emerald/15 px-4 py-2 text-sm text-emerald">{searchParams.ok}</p>}
      {searchParams.err && <p className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300">{searchParams.err}</p>}
      {conf.size > 0 && (
        <div role="alert" className="rounded-xl border border-amber-400/60 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
          <b>⚠ Bentrok penugasan.</b> Pelayan yang sama bertugas di lebih dari satu posisi:
          <ul className="mt-1 list-disc pl-5">{[...conf].map(([id, p]) => <li key={id}><b>{nm(id)}</b> — {p.join(' & ')}</li>)}</ul>
        </div>
      )}

      <section className="rounded-2xl border border-line bg-card p-4">
        <h2 className="mb-3 font-semibold">Info Liturgi</h2>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-lg font-medium">{v.theme || <span className="text-mut">Tema belum diisi</span>}</span>
          {v.stole && <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-xs"><i className="inline-block h-3 w-3 rounded-full border border-slate-500" style={{ background: STOLE_COLOR[v.stole] ?? '#64748B' }} />Stola {v.stole}</span>}
        </div>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          {info.filter(([, x]) => x).map(([k, x]) => <div key={k}><dt className="lbl">{k}</dt><dd className="text-sm">{x}</dd></div>)}
        </dl>
      </section>

      <section className="rounded-2xl border border-line bg-card">
        <div className="flex items-center justify-between border-b border-line p-4">
          <h2 className="font-semibold">Petugas</h2>
          <span className={`rounded-full px-2.5 py-0.5 text-xs ${stats.missing.length ? 'bg-red-500/20 text-red-300' : 'bg-emerald/20 text-emerald'}`}>
            {stats.filled}/{stats.total} terisi{stats.missing.length ? ` · kosong: ${stats.missing.join(', ')}` : ''}
          </span>
        </div>
        <ul>
          {pos.map((p) => {
            const wa = p.servantId ? byId.get(p.servantId)?.whatsapp : '';
            const a = v.assignments.find((x) => x.id === p.assignmentId);
            return (
              <li key={p.key} className={`border-b border-line/60 p-3 ${p.servantId && conf.has(p.servantId) ? 'bg-amber-400/10' : ''}`}>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="w-36 text-sm text-mut">{p.label}</span>
                  <span className="min-w-0 flex-1 font-medium">
                    {p.name ?? <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-xs font-normal text-red-300">Belum terdaftar</span>}
                    {p.servantId && conf.has(p.servantId) && <span className="ml-2 text-xs text-amber-300">⚠ bentrok</span>}
                  </span>
                  {wa && <a href={waLink(wa)} target="_blank" rel="noopener noreferrer" className="text-xs text-emerald hover:underline">WA +{wa}</a>}
                  <details className="relative">
                    <summary className="btn-o cursor-pointer list-none text-sm">{p.pic ? 'Ganti PIC' : p.name ? 'Ganti / Tukar' : 'Isi petugas'}</summary>
                    <div className="mt-2 w-full min-w-[260px] rounded-xl border border-line bg-bg p-3 sm:absolute sm:right-0 sm:z-10 sm:w-80 sm:shadow-2xl">
                      {p.pic ? (
                        <form action={changePic} className="space-y-2">
                          <input type="hidden" name="serviceId" value={v.id} />
                          <select name="picId" className="inp" defaultValue={v.picId ?? ''}><option value="">— Kosongkan —</option>{pics.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
                          <button className="btn w-full">Simpan PIC</button>
                        </form>
                      ) : (
                        <form action={swapAssignment} className="space-y-2">
                          <input type="hidden" name="assignmentId" value={p.assignmentId ?? ''} />
                          <label className="lbl">{p.name ? `Pengganti ${p.name}` : 'Pelayan'}</label>
                          <select name="toServantId" className="inp" required defaultValue="">
                            <ServantOptions servants={servants.filter((s) => s.id !== p.servantId)} roleCode={servantRoleFor(p.role, a?.instrument)} mode="swap" />
                          </select>
                          <label className="lbl">Catatan alasan{p.name ? '' : ' (opsional)'}</label>
                          <input name="reason" className="inp" placeholder="mis. berhalangan hadir / sakit" maxLength={300} required={!!p.name} />
                          <button className="btn w-full">Simpan pergantian</button>
                        </form>
                      )}
                    </div>
                  </details>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="rounded-2xl border border-line bg-card p-4">
        <h2 className="mb-3 font-semibold">Riwayat pergantian</h2>
        {!logs.length && <p className="text-sm text-mut">Belum ada pergantian pelayan.</p>}
        <ul className="space-y-2">
          {logs.map((l) => (
            <li key={l.id} className="text-sm">
              <b>{labelOf.get(l.assignmentId) ?? l.assignment.role}</b>: {nm(l.fromServantId)} → {nm(l.toServantId)}
              {l.reason && <span className="text-slate-300"> — {l.reason}</span>}
              <div className="text-xs text-mut">{when.format(l.createdAt)} oleh {l.byUser?.name ?? 'akun yang sudah dihapus'}</div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
