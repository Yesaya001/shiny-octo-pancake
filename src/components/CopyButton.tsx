'use client';
import { useState } from 'react';

export default function CopyButton({ text, label = 'Salin Teks WA', className = 'btn-o' }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback untuk koneksi non-HTTPS (clipboard API tidak tersedia).
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 2000);
  };
  return <button type="button" onClick={copy} className={className}>{done ? 'Tersalin ✓' : label}</button>;
}
