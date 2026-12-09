'use client';
import { useState } from 'react';
import { clearAll, markAllRead } from '@/app/(app)/notif-actions';

export type NotifView = { id: string; type: string; title: string; body: string; when: string; read: boolean };
const ICON: Record<string, string> = { JADWAL: '📅', UBAH: '✏️', TUKAR: '🔁', LATIHAN: '🎶', RSVP: '✅' };

export default function NotificationDrawer({ items, unread }: { items: NotifView[]; unread: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="relative rounded-xl border border-line px-3 py-2 text-lg leading-none hover:bg-white/5" aria-label="Notifikasi">
        🔔
        {unread > 0 && <span className="absolute -right-1.5 -top-1.5 min-w-5 rounded-full bg-red-500 px-1.5 text-center text-[11px] font-bold">{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && <div className="fixed inset-0 z-40 bg-black/50" onClick={() => setOpen(false)} />}
      <aside className={`fixed right-0 top-0 z-50 flex h-full w-full max-w-sm flex-col border-l border-line bg-card shadow-2xl transition-transform duration-200 ${open ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="flex items-center justify-between border-b border-line p-4">
          <b>Notifikasi</b>
          <button onClick={() => setOpen(false)} className="text-xl text-mut" aria-label="Tutup">×</button>
        </div>
        <div className="flex gap-2 border-b border-line p-3">
          <form action={markAllRead} className="flex-1"><button className="btn-o w-full text-xs" disabled={!unread}>Tandai semua sudah dibaca</button></form>
          <form action={clearAll}><button className="btn-o text-xs" disabled={!items.length}>Bersihkan</button></form>
        </div>
        <div className="flex-1 overflow-y-auto">
          {!items.length && <p className="p-6 text-center text-sm text-mut">Belum ada notifikasi.</p>}
          {items.map((n) => (
            <div key={n.id} className={`flex gap-3 border-b border-line p-4 ${n.read ? 'opacity-60' : 'bg-white/[0.03]'}`}>
              <span className="text-lg">{ICON[n.type] ?? '🔔'}</span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">{n.title}{!n.read && <span className="ml-2 inline-block h-2 w-2 rounded-full bg-emerald" />}</div>
                {n.body && <div className="text-sm text-slate-300">{n.body}</div>}
                <div className="mt-1 text-xs text-mut">{n.when}</div>
              </div>
            </div>
          ))}
        </div>
      </aside>
    </>
  );
}
