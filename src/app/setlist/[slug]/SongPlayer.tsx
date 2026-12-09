'use client';
import { useEffect, useRef, useState } from 'react';
import { MAX_SEMI, keyLabel, transposeChordText } from '@/lib/setlist';

export type SongView = {
  order: number; title: string; baseKey: string; youtubeId: string | null; youtubeRaw: string | null;
  audioSrc: string | null; lyrics: string | null;
};

/** Satu lagu: pemutar (YouTube atau audio) + kontrol transpose nada & chord secara real-time. */
export default function SongPlayer({ song }: { song: SongView }) {
  const [semis, setSemis] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);

  // Transpose audio lokal: playbackRate menggeser pitch (dan tempo ikut berubah).
  const applyRate = () => {
    const a = audioRef.current as (HTMLAudioElement & { webkitPreservesPitch?: boolean }) | null;
    if (!a) return;
    a.preservesPitch = false;
    a.webkitPreservesPitch = false;
    a.playbackRate = Math.pow(2, semis / 12);
  };
  useEffect(applyRate, [semis]); // eslint-disable-line react-hooks/exhaustive-deps

  const lyrics = song.lyrics ? transposeChordText(song.lyrics, semis) : null;
  const shift = (d: number) => setSemis((x) => Math.max(-MAX_SEMI, Math.min(MAX_SEMI, x + d)));

  return (
    <article className="rounded-2xl border border-line bg-card p-4">
      <header className="flex flex-wrap items-center gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent/30 text-sm font-bold">{song.order}</span>
        <h3 className="min-w-0 flex-1 font-semibold leading-snug">{song.title}</h3>
        {song.baseKey && (
          <span className="rounded-lg bg-emerald/15 px-2.5 py-1 text-sm">Nada <b className="font-mono text-emerald">{keyLabel(song.baseKey, semis)}</b></span>
        )}
      </header>

      {song.baseKey && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-bg p-2">
          <span className="text-xs text-mut">Transpose</span>
          <button type="button" onClick={() => shift(-1)} disabled={semis <= -MAX_SEMI} className="btn-o w-11 text-lg leading-none" aria-label="Turunkan satu semitone">-</button>
          <span className="w-14 text-center font-mono text-sm">{semis > 0 ? `+${semis}` : semis}</span>
          <button type="button" onClick={() => shift(1)} disabled={semis >= MAX_SEMI} className="btn-o w-11 text-lg leading-none" aria-label="Naikkan satu semitone">+</button>
          {semis !== 0 && <button type="button" onClick={() => setSemis(0)} className="ml-auto text-xs text-mut underline">Kembali ke asli</button>}
        </div>
      )}

      {song.youtubeId && (
        <div className="mt-3 aspect-video overflow-hidden rounded-xl bg-black">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${song.youtubeId}`}
            title={song.title}
            className="h-full w-full"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            loading="lazy"
          />
        </div>
      )}
      {song.youtubeRaw && !song.youtubeId && <p className="mt-2 text-xs text-mut">Video belum tersedia.</p>}
      {song.youtubeId && song.baseKey && (
        <p className="mt-1 text-xs text-mut">Untuk video YouTube, transpose hanya mengubah tampilan nada &amp; chord.</p>
      )}

      {song.audioSrc && (
        <div className="mt-3">
          <audio ref={audioRef} controls preload="none" src={song.audioSrc} onPlay={applyRate} onLoadedMetadata={applyRate} className="w-full" />
          {song.baseKey && <p className="mt-1 text-xs text-mut">Audio: transpose menggeser pitch, tempo ikut berubah.</p>}
        </div>
      )}

      {lyrics && (
        <details className="mt-3" open={!song.youtubeId && !song.audioSrc}>
          <summary className="cursor-pointer text-sm font-semibold text-violet-200">Lirik &amp; Chord</summary>
          <pre className="mt-2 overflow-x-auto whitespace-pre font-mono text-sm leading-7 text-slate-100">{lyrics}</pre>
        </details>
      )}
    </article>
  );
}
