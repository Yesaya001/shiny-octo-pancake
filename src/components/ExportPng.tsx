'use client';
import { fmtShort, SESSION_SHORT, type Matrix } from '@/lib/schedule';

const C = { bg: '#0F172A', card: '#1E293B', line: '#334155', text: '#E2E8F0', mut: '#94A3B8', red: '#F87171', amber: 'rgba(251,191,36,0.25)' };

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean), lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width <= maxW) cur = t;
    else { if (cur) lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].replace(/.{0,2}$/, '…'); }
  return lines.map((l) => { let x = l; while (x.length > 1 && ctx.measureText(x).width > maxW) x = x.slice(0, -2) + '…'; return x; });
}

/** Menggambar matriks ke <canvas> lalu mengunduhnya sebagai PNG (tanpa pustaka tambahan). */
export default function ExportPng({ matrix, filename }: { matrix: Matrix; filename: string }) {
  const run = () => {
    const m = matrix, S = 2, PAD = 16, TITLE = 40, LW = 150, CW = 175, RH = 30, IH = 46;
    const W = PAD * 2 + LW + CW * m.cols.length;
    const H = PAD * 2 + TITLE + RH * 2 + IH * m.info.length + RH * m.rows.length;
    const cv = document.createElement('canvas');
    cv.width = W * S; cv.height = H * S;
    const ctx = cv.getContext('2d')!;
    ctx.scale(S, S);
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 18px system-ui, sans-serif'; ctx.fillStyle = C.text; ctx.fillText(`${m.title} — GKT Sinai Batu`, PAD, PAD + 16);

    const x0 = PAD, y0 = PAD + TITLE;
    const box = (x: number, y: number, w: number, h: number, fill?: string) => {
      if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
      ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    };
    const put = (t: string, x: number, y: number, w: number, color: string, bold = false, center = false) => {
      ctx.font = `${bold ? '600 ' : ''}12px system-ui, sans-serif`; ctx.fillStyle = color;
      let s = t; while (s.length > 1 && ctx.measureText(s).width > w - 12) s = s.slice(0, -2) + '…';
      ctx.fillText(s, center ? x + (w - ctx.measureText(s).width) / 2 : x + 8, y);
    };

    // header: tanggal (digabung per tanggal) + sesi
    box(x0, y0, LW, RH * 2, C.card);
    for (let i = 0; i < m.cols.length;) {
      let j = i; while (j < m.cols.length && m.cols[j].date === m.cols[i].date) j++;
      box(x0 + LW + CW * i, y0, CW * (j - i), RH, C.card);
      put(fmtShort(m.cols[i].date), x0 + LW + CW * i, y0 + RH / 2, CW * (j - i), C.text, true, true);
      i = j;
    }
    m.cols.forEach((c, i) => { box(x0 + LW + CW * i, y0 + RH, CW, RH, C.card); put(`${SESSION_SHORT[c.session] ?? c.session} · ${c.time}`, x0 + LW + CW * i, y0 + RH * 1.5, CW, C.mut, false, true); });

    let y = y0 + RH * 2;
    for (const r of m.info) {
      box(x0, y, LW, IH, C.card); put(r.label, x0, y + IH / 2, LW, C.mut, true);
      r.cells.forEach((t, i) => {
        box(x0 + LW + CW * i, y, CW, IH);
        ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = C.text;
        wrap(ctx, t, CW - 14, 2).forEach((l, k, a) => ctx.fillText(l, x0 + LW + CW * i + 8, y + IH / 2 + (k - (a.length - 1) / 2) * 15));
      });
      y += IH;
    }
    for (const r of m.rows) {
      box(x0, y, LW, RH, C.card); put(r.label, x0, y + RH / 2, LW, C.mut, true);
      r.cells.forEach((t, i) => {
        box(x0 + LW + CW * i, y, CW, RH, r.conflict[i] ? C.amber : undefined);
        if (t === null) put('·', x0 + LW + CW * i, y + RH / 2, CW, C.line, false, true);
        else if (t === '') put('— kosong', x0 + LW + CW * i, y + RH / 2, CW, C.red);
        else put(t, x0 + LW + CW * i, y + RH / 2, CW, C.text);
      });
      y += RH;
    }
    cv.toBlob((b) => {
      if (!b) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b); a.download = filename; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }, 'image/png');
  };
  return <button type="button" onClick={run} className="btn-o">Export PNG</button>;
}
