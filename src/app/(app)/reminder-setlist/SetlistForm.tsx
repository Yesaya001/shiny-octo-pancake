'use client';
import { useState } from 'react';
import { BASE_KEYS } from '@/lib/setlist';

export type RehearsalInit = { date: string; time: string; note: string };
export type SongInit = { title: string; baseKey: string; youtubeUrl: string; lyrics: string; audioPath: string | null };
type Row<T> = T & { k: number };

let seq = 0;
const nextK = () => ++seq;

export default function SetlistForm({ serviceId, action, rehearsals, songs }: {
  serviceId: string;
  action: (fd: FormData) => Promise<void>;
  rehearsals: RehearsalInit[];
  songs: SongInit[];
}) {
  const [rs, setRs] = useState<Row<RehearsalInit>[]>(() => rehearsals.map((r) => ({ ...r, k: nextK() })));
  const [ss, setSs] = useState<Row<SongInit>[]>(() => songs.map((x) => ({ ...x, k: nextK() })));

  return (
    <form action={action} encType="multipart/form-data" className="space-y-6">
      <input type="hidden" name="serviceId" value={serviceId} />

      <section className="rounded-2xl border border-line bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Jadwal Latihan</h2>
          <button type="button" className="btn-o text-xs" onClick={() => setRs((x) => [...x, { date: '', time: '18:30', note: '', k: nextK() }])}>+ Tambah sesi</button>
        </div>
        <div className="space-y-2">
          {rs.map((r) => (
            <div key={r.k} className="grid gap-2 sm:grid-cols-[1fr_120px_1fr_auto]">
              <input type="date" name="rDate" defaultValue={r.date} className="inp" aria-label="Tanggal latihan" />
              <input type="time" name="rTime" defaultValue={r.time} className="inp" aria-label="Jam latihan" />
              <input name="rNote" defaultValue={r.note} className="inp" placeholder="Catatan (mis. Latihan rutin)" maxLength={200} />
              <button type="button" className="btn-o text-xs text-red-300" onClick={() => setRs((x) => x.filter((y) => y.k !== r.k))}>Hapus</button>
            </div>
          ))}
          {!rs.length && <p className="text-sm text-mut">Belum ada sesi latihan.</p>}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Daftar Lagu (Setlist)</h2>
          <button type="button" className="btn-o text-xs" onClick={() => setSs((x) => [...x, { title: '', baseKey: 'C', youtubeUrl: '', lyrics: '', audioPath: null, k: nextK() }])}>+ Tambah lagu</button>
        </div>
        {!ss.length && <p className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-mut">Belum ada lagu. Tambahkan lagu pertama.</p>}
        {ss.map((x, i) => (
          <div key={x.k} className="space-y-3 rounded-2xl border border-line bg-card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-accent/30 text-xs font-bold">{i + 1}</span>
              <input name="title" defaultValue={x.title} className="inp min-w-0 flex-1" placeholder="Judul lagu" maxLength={150} aria-label="Judul lagu" />
              <select name="baseKey" defaultValue={x.baseKey} className="inp w-28" aria-label="Nada dasar">
                <option value="">Nada</option>
                {BASE_KEYS.map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
              <button type="button" className="btn-o text-xs text-red-300" onClick={() => setSs((y) => y.filter((z) => z.k !== x.k))}>Hapus</button>
            </div>
            <input name="youtubeUrl" defaultValue={x.youtubeUrl} className="inp" placeholder="Link YouTube (opsional), mis. https://youtu.be/…" />
            <div>
              <label className="lbl">Audio MP3 / M4A (opsional, maks. 15 MB)</label>
              <input type="file" name="audio" accept=".mp3,.m4a,audio/mpeg,audio/mp4" className="block w-full text-sm text-mut file:mr-3 file:rounded-lg file:border-0 file:bg-accent/30 file:px-3 file:py-2 file:text-violet-100" />
              <input type="hidden" name="keepAudio" value={x.audioPath ?? ''} />
              {x.audioPath && <p className="mt-1 text-xs text-mut">Audio tersimpan: {x.audioPath.split('/').pop()}. Pilih file baru untuk mengganti.</p>}
            </div>
            <textarea name="lyrics" rows={6} defaultValue={x.lyrics} className="inp font-mono" placeholder={'Lirik & chord (opsional)\nG       C       D\nBersukacitalah hai jiwaku\nAtau tulis chord dalam kurung: [G]Bersukacita [C]hai jiwaku'} />
          </div>
        ))}
      </section>

      <button type="submit" className="btn w-full sm:w-auto">Simpan setlist &amp; buat link publik</button>
    </form>
  );
}
