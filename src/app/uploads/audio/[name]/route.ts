import { NextRequest } from 'next/server';
import { readFile } from 'fs/promises';
import path from 'path';
import { AUDIO_DIR } from '@/lib/audio';

export const dynamic = 'force-dynamic';

/** Menyajikan file audio setlist dengan dukungan HTTP Range (dibutuhkan pemutar iOS/Safari untuk seek). */
export async function GET(req: NextRequest, { params }: { params: { name: string } }) {
  const name = path.basename(params.name);
  if (!/^[\w.-]+\.(mp3|m4a)$/i.test(name)) return new Response('Not found', { status: 404 });
  let buf: Buffer;
  try {
    buf = await readFile(path.join(AUDIO_DIR, name));
  } catch {
    return new Response('Not found', { status: 404 });
  }
  const type = name.toLowerCase().endsWith('.mp3') ? 'audio/mpeg' : 'audio/mp4';
  const total = buf.length;
  const common = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=86400' };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') ?? '');
  if (m && (m[1] || m[2])) {
    let start: number, end: number;
    if (m[1] === '') { start = Math.max(total - Number(m[2]), 0); end = total - 1; }
    else { start = Number(m[1]); end = m[2] === '' ? total - 1 : Math.min(Number(m[2]), total - 1); }
    if (start > end || start >= total) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${total}` } });
    return new Response(new Uint8Array(buf.subarray(start, end + 1)), {
      status: 206,
      headers: { ...common, 'Content-Range': `bytes ${start}-${end}/${total}`, 'Content-Length': String(end - start + 1) },
    });
  }
  return new Response(new Uint8Array(buf), { headers: { ...common, 'Content-Length': String(total) } });
}
