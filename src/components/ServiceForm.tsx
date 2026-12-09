'use client';
import { useState } from 'react';
import Link from 'next/link';
import { saveService } from '@/app/(app)/jadwal-ibadah/actions';
import { INSTRUMENTS, INSTR_LABEL, SESSION_KEYS, SESSION_TIME, STOLES, type FormInit } from '@/lib/schedule';
import { SESSIONS } from '@/lib/constants';
import type { ServantOpt } from '@/lib/schedule-db';
import ServantOptions from './ServantOptions';

type Props = { init: FormInit; servants: ServantOpt[]; pics: { id: string; name: string }[]; taken: string[] };
const set = <T,>(arr: T[], i: number, v: T) => arr.map((x, j) => (j === i ? v : x));

export default function ServiceForm({ init, servants, pics, taken }: Props) {
  const [date, setDate] = useState(init.date);
  const [session, setSession] = useState(init.session);
  const [time, setTime] = useState(init.time);
  const [pembicara, setPembicara] = useState(init.pembicara);
  const [liturgis, setLiturgis] = useState(init.liturgis);
  const [singers, setSingers] = useState(init.singers);
  const [pemusik, setPemusik] = useState(init.pemusik);
  const [penyambut, setPenyambut] = useState(init.penyambut);
  const [kolektan, setKolektan] = useState(init.kolektan);
  const [multimedia, setMultimedia] = useState(init.multimedia);
  const [soundman, setSoundman] = useState(init.soundman);
  const [penatua, setPenatua] = useState(init.penatua);

  // ---- Detektor bentrok: pelayan sama di dua posisi pada ibadah ini ----
  const nth: Record<string, number> = {};
  const entries: [string, string][] = [
    ['Pembicara', pembicara], ['Liturgis', liturgis],
    ...singers.map((v, i): [string, string] => [`Singer ${i + 1}`, v]),
    ...pemusik.map((p): [string, string] => { const n = (nth[p.inst] = (nth[p.inst] ?? 0) + 1); return [INSTR_LABEL[p.inst] + (n > 1 ? ` ${n}` : ''), p.id]; }),
    ...penyambut.map((v, i): [string, string] => [`Penyambut ${i + 1}`, v]),
    ...kolektan.map((v, i): [string, string] => [`Kolektan ${i + 1}`, v]),
    ['Multimedia', multimedia], ['Soundman', soundman], ['Penatua', penatua],
  ];
  const where = new Map<string, string[]>();
  for (const [label, id] of entries) if (id) where.set(id, [...(where.get(id) ?? []), label]);
  const dup = new Map([...where].filter(([, v]) => v.length > 1));
  const nameOf = (id: string) => servants.find((s) => s.id === id)?.label ?? '?';
  const cls = (v: string) => `inp ${v && dup.has(v) ? '!border-amber-400 ring-1 ring-amber-400/60' : ''}`;
  const clash = !!date && taken.includes(`${date}|${session}`);

  const sel = (name: string, value: string, on: (v: string) => void, roleCode: string | null) => (
    <select name={name} value={value} onChange={(e) => on(e.target.value)} className={cls(value)}>
      <ServantOptions servants={servants} roleCode={roleCode} />
    </select>
  );
  const row = (label: string, node: React.ReactNode, extra?: React.ReactNode, key?: React.Key) => (
    <div key={key} className="grid items-center gap-2 sm:grid-cols-[150px_1fr_auto]"><span className="text-sm text-slate-300">{label}</span>{node}{extra ?? <span />}</div>
  );
  const card = 'rounded-2xl border border-line bg-card p-4';

  return (
    <form action={saveService} className="space-y-4">
      {init.id && <input type="hidden" name="id" value={init.id} />}

      <section className={card}>
        <h2 className="mb-3 font-semibold">Info Liturgi</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <div><label className="lbl">Tanggal ibadah</label><input type="date" name="date" value={date} onChange={(e) => setDate(e.target.value)} className="inp" required /></div>
          <div className="sm:col-span-2"><label className="lbl">Kebaktian</label>
            <select name="session" value={session} onChange={(e) => { setSession(e.target.value); setTime(SESSION_TIME[e.target.value]); }} className="inp">
              {SESSION_KEYS.map((k) => <option key={k} value={k}>{k === 'KU1' ? 'KU 1 – ' : k === 'KU2' ? 'KU 2 – ' : ''}{SESSIONS[k]}</option>)}
            </select></div>
          <div><label className="lbl">Jam</label><input type="time" name="time" value={time} onChange={(e) => setTime(e.target.value)} className="inp" required /></div>
        </div>
        {clash && <p className="mt-3 rounded-xl border border-amber-400/50 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">⚠ Jadwal untuk tanggal dan kebaktian ini sudah ada. Pilih tanggal/sesi lain, atau ubah jadwal yang ada.</p>}
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_200px]">
          <div><label className="lbl">Tema</label><input name="theme" defaultValue={init.theme} className="inp" maxLength={200} /></div>
          <div><label className="lbl">Warna stola</label>
            <select name="stole" defaultValue={init.stole} className="inp"><option value="">—</option>{STOLES.map((x) => <option key={x}>{x}</option>)}
              {init.stole && !(STOLES as readonly string[]).includes(init.stole) && <option>{init.stole}</option>}</select></div>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div><label className="lbl">Ayat referensi</label><input name="verse" defaultValue={init.verse} className="inp" placeholder="mis. Yesaya 40:1-5" maxLength={200} /></div>
          <div><label className="lbl">Introitus</label><input name="introitus" defaultValue={init.introitus} className="inp" maxLength={300} /></div>
        </div>
        <div className="mt-3"><label className="lbl">Petunjuk Hidup Baru (PHB)</label><input name="phb" defaultValue={init.phb} className="inp" maxLength={300} /></div>
        <div className="mt-3"><label className="lbl">Keterangan</label><textarea name="note" defaultValue={init.note} rows={2} className="inp" maxLength={1000} /></div>
      </section>

      <section className={`${card} space-y-3`}>
        <h2 className="font-semibold">Penugasan Pelayan</h2>
        <p className="text-xs text-mut">Daftar mengikuti Data Pelayan yang aktif; pelayan yang sesuai peran ditampilkan lebih dulu.</p>
        {dup.size > 0 && (
          <div role="alert" className="rounded-xl border border-amber-400/60 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
            <b>⚠ Bentrok penugasan.</b> Pelayan berikut dijadwalkan di lebih dari satu posisi pada ibadah ini:
            <ul className="mt-1 list-disc pl-5">{[...dup].map(([id, pos]) => <li key={id}><b>{nameOf(id)}</b> — {pos.join(' & ')}</li>)}</ul>
            <span className="text-xs text-amber-200/80">Jadwal tetap bisa disimpan, tetapi sebaiknya diperbaiki.</span>
          </div>
        )}
        {row('Pembicara', sel('PEMBICARA', pembicara, setPembicara, 'PEMBICARA'))}
        {row('Liturgis', sel('LITURGIS', liturgis, setLiturgis, 'LITURGIS'))}

        <div className="space-y-2 border-t border-line pt-3">
          {singers.map((v, i) => row(`Singer ${i + 1}`, sel('SINGER', v, (x) => setSingers(set(singers, i, x)), 'SINGER'),
            <button type="button" className="btn-o" aria-label={`Hapus Singer ${i + 1}`} onClick={() => setSingers(singers.filter((_, j) => j !== i))}>×</button>, i))}
          <button type="button" className="btn-o" onClick={() => setSingers([...singers, ''])}>+ Tambah singer</button>
        </div>

        <div className="space-y-2 border-t border-line pt-3">
          {pemusik.map((p, i) => (
            <div key={i} className="grid items-center gap-2 sm:grid-cols-[150px_1fr_auto]">
              <select name="pm_inst" value={p.inst} onChange={(e) => setPemusik(set(pemusik, i, { ...p, inst: e.target.value }))} className="inp">
                {INSTRUMENTS.map((x) => <option key={x} value={x}>{INSTR_LABEL[x]}</option>)}
              </select>
              <select name="pm_id" value={p.id} onChange={(e) => setPemusik(set(pemusik, i, { ...p, id: e.target.value }))} className={cls(p.id)}>
                <ServantOptions servants={servants} roleCode={p.inst} />
              </select>
              <button type="button" className="btn-o" aria-label="Hapus pemusik" onClick={() => setPemusik(pemusik.filter((_, j) => j !== i))}>×</button>
            </div>
          ))}
          <button type="button" className="btn-o" onClick={() => setPemusik([...pemusik, { inst: 'GUITAR', id: '' }])}>+ Tambah pemusik</button>
        </div>

        <div className="space-y-2 border-t border-line pt-3">
          {penyambut.map((v, i) => row(`Penyambut ${i + 1}`, sel('PENYAMBUT', v, (x) => setPenyambut(set(penyambut, i, x)), 'PENYAMBUT'), undefined, i))}
        </div>
        <div className="space-y-2 border-t border-line pt-3">
          {kolektan.map((v, i) => row(`Kolektan ${i + 1}`, sel('KOLEKTAN', v, (x) => setKolektan(set(kolektan, i, x)), 'KOLEKTAN'), undefined, i))}
        </div>
        <div className="space-y-2 border-t border-line pt-3">
          {row('Multimedia', sel('MULTIMEDIA', multimedia, setMultimedia, 'MULTIMEDIA'))}
          {row('Soundman', sel('SOUNDMAN', soundman, setSoundman, 'SOUNDMAN'))}
          {row('Penatua', sel('PENATUA', penatua, setPenatua, 'PENATUA'))}
          {row('PIC Ibadah', (
            <select name="picId" defaultValue={init.picId} className="inp"><option value="">— Belum diisi —</option>{pics.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          ))}
        </div>
      </section>

      <div className="flex gap-2">
        <button className="btn" disabled={clash}>{init.id ? 'Simpan perubahan' : 'Simpan jadwal'}</button>
        <Link href={init.id ? `/jadwal-ibadah/${init.id}` : '/jadwal-ibadah'} className="btn-o">Batal</Link>
      </div>
    </form>
  );
}
