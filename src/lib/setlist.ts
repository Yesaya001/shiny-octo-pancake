// Logika murni Setlist & latihan (tanpa akses database): aman dipakai di server maupun client.
import { SESSIONS } from './constants';
import { fmtLong, fromYmd, positions, ymd, type SView } from './schedule';

export const BASE_KEYS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
export const MAX_SEMI = 12;
const CHROM = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const TO_SHARP: Record<string, string> = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#' };
const TO_FLAT: Record<string, string> = { 'C#': 'Db', 'D#': 'Eb', 'G#': 'Ab', 'A#': 'Bb' };

/** Transpose satu nama nada (C, C#, Bb, …) sebanyak `semis` semitone. Hasil memakai nama yang lazim dipakai musisi. */
export function transposeNote(note: string, semis: number): string {
  const i = CHROM.indexOf(TO_SHARP[note] ?? note);
  if (i < 0) return note;
  const out = CHROM[(((i + semis) % 12) + 12) % 12];
  return TO_FLAT[out] ?? out;
}

/** Nada dasar setelah transpose, mis. "G" + 2 → "A". */
export const keyLabel = (base: string, semis: number) => (base ? transposeNote(base, semis) : '—');

// Akar nada + kualitas (m, maj7, sus4, …) + bass opsional (/G). Kualitas dibatasi agar kata biasa tidak dianggap chord.
const CHORD_RE = /^([A-G])([#b]?)((?:maj|min|m|M|dim|aug|sus|add|\d|\+|-|°)*)(?:\/([A-G])([#b]?))?$/;

/** Transpose satu token chord. Mengembalikan null bila token bukan chord. */
export function transposeChord(tok: string, semis: number): string | null {
  const m = CHORD_RE.exec(tok);
  if (!m) return null;
  const root = transposeNote(m[1] + m[2], semis);
  const bass = m[4] ? '/' + transposeNote(m[4] + (m[5] ?? ''), semis) : '';
  return root + m[3] + bass;
}

/**
 * Transpose seluruh teks lirik & chord.
 * - Chord dalam kurung siku [G] selalu diubah (format ChordPro).
 * - Baris yang seluruh isinya chord (mis. "C   G   Am") ikut diubah; baris lirik biasa tidak disentuh.
 */
export function transposeChordText(text: string, semis: number): string {
  if (!semis) return text;
  return text
    .split('\n')
    .map((line) => {
      const toks = line.trim().split(/\s+/).filter(Boolean);
      const chordLine = toks.length > 0 && toks.every((t) => CHORD_RE.test(t));
      return line.replace(/\[([^\]]+)\]|(\S+)/g, (whole: string, br: string | undefined, word: string | undefined) => {
        if (br !== undefined) return `[${transposeChord(br, semis) ?? br}]`;
        if (chordLine && word !== undefined) return transposeChord(word, semis) ?? word;
        return whole;
      });
    })
    .join('\n');
}

/** Ambil ID video (11 karakter) dari link youtube.com / youtu.be / shorts / embed. Null bila tidak valid. */
export function youtubeId(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  let id: string | null = null;
  if (u.hostname === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
  else if (/(^|\.)youtube\.com$/.test(u.hostname)) {
    if (u.pathname === '/watch') id = u.searchParams.get('v');
    else id = /^\/(embed|shorts|live)\/([^/?#]+)/.exec(u.pathname)?.[2] ?? null;
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

// ---------- waktu (WIB = UTC+7) ----------
const WIB_MS = 7 * 3600e3;
export const wibParts = (d: Date) => {
  const s = new Date(d.getTime() + WIB_MS).toISOString();
  return { date: s.slice(0, 10), time: s.slice(11, 16) };
};
export const addDays = (s: string, n: number) => ymd(new Date(fromYmd(s).getTime() + n * 86400e3));
export function wibMonthRange(m: string) {
  const [y, mo] = m.split('-').map(Number);
  const next = new Date(Date.UTC(y, mo, 1)).toISOString().slice(0, 7);
  return { start: new Date(`${m}-01T00:00:00+07:00`), end: new Date(`${next}-01T00:00:00+07:00`) };
}
/** Contoh: "Rabu 9 Desember 2026 pukul 18.30 WIB". */
export function fmtRehearsal(d: Date): string {
  const day = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(d);
  return `${day} pukul ${wibParts(d).time.replace(':', '.')} WIB`;
}

/** Teks siap kirim ke WhatsApp: info ibadah, jadwal latihan, link setlist, dan pelayan bertugas. */
export function buildWaText(o: { view: SView; rehearsals: { startsAt: Date; note: string }[]; url: string | null }): string {
  const v = o.view;
  const L: string[] = [];
  const title = SESSIONS[v.session as keyof typeof SESSIONS] ?? v.session;
  L.push(`🙏 *${title}*`, `📅 ${fmtLong(v.date)}`, `🕖 Pukul ${v.time} WIB`);
  if (v.theme) L.push(`✨ Tema: ${v.theme}`);
  if (v.stole) L.push(`🎨 Warna stola: ${v.stole}`);
  L.push('', '🎶 *Jadwal Latihan*');
  if (!o.rehearsals.length) L.push('• Belum ditetapkan');
  for (const r of [...o.rehearsals].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())) {
    L.push(`• ${fmtRehearsal(r.startsAt)}${r.note ? ` (${r.note})` : ''}`);
  }
  if (o.url) L.push('', '🎵 *Setlist & lagu (buka link ini):*', o.url);
  L.push('', '👥 *Pelayan Bertugas*');
  for (const p of positions(v)) L.push(`• ${p.label}: ${p.name ?? '_belum terisi_'}`);
  L.push('', 'Mohon konfirmasi kehadiran lewat link setlist di atas. Tuhan memberkati. 🙏');
  return L.join('\n');
}
