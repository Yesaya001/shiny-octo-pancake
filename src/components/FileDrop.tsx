'use client';
import { useRef, useState, type DragEvent } from 'react';

const fmtSize = (n: number) => (n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(2)} MB`);

/** Area upload bertema dark: drag-and-drop atau klik, menampilkan nama file terpilih dan tombol Batal. Tetap memakai <input type="file"> asli di dalam form. */
export default function FileDrop({ name, accept, required }: { name: string; accept: string; required?: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');
  const exts = accept.split(',').map((x) => x.trim().toLowerCase());

  const apply = (f: File | null) => {
    const input = inputRef.current;
    if (!input) return;
    if (!f) { input.value = ''; setFile(null); setError(''); return; }
    if (!exts.some((x) => f.name.toLowerCase().endsWith(x))) {
      input.value = ''; setFile(null); setError(`Format tidak didukung. Pilih file ${exts.join(', ')}.`); return;
    }
    const dt = new DataTransfer();
    dt.items.add(f);
    input.files = dt.files;
    setFile(f); setError('');
  };

  const onDrop = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault(); setOver(false);
    apply(e.dataTransfer.files[0] ?? null);
  };

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        name={name}
        accept={accept}
        required={required}
        tabIndex={-1}
        className="sr-only"
        onChange={(e) => apply(e.target.files?.[0] ?? null)}
      />
      {!file ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={onDrop}
          className={`flex w-full flex-col items-center gap-1 rounded-xl border-2 border-dashed px-4 py-5 text-center transition ${over ? 'border-emerald bg-emerald/10' : 'border-line bg-bg hover:border-slate-500'}`}
        >
          <svg viewBox="0 0 24 24" className="mb-1 h-6 w-6 text-emerald" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V4m0 0l-4 4m4-4l4 4M4 15v3a2 2 0 002 2h12a2 2 0 002-2v-3" /></svg>
          <span className="text-sm font-medium text-slate-200">Seret file ke sini, atau klik untuk memilih</span>
          <span className="text-xs text-mut">{exts.join(', ')}</span>
        </button>
      ) : (
        <div className="flex items-center gap-3 rounded-xl border border-line bg-bg px-3 py-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald/15 text-xs font-bold text-emerald">
            {file.name.split('.').pop()?.toUpperCase().slice(0, 4)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-100">{file.name}</p>
            <p className="text-xs text-mut">{fmtSize(file.size)} · siap diimpor</p>
          </div>
          <button type="button" onClick={() => apply(null)} className="rounded-lg px-2.5 py-1.5 text-sm text-red-300 hover:bg-red-500/10">Batal</button>
        </div>
      )}
      {error && <p className="mt-2 text-xs text-red-300">{error}</p>}
    </div>
  );
}
