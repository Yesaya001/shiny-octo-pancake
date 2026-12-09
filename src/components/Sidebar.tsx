'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: '🏠' },
  { href: '/jadwal-bulanan', label: 'Jadwal Bulanan', icon: '📅' },
  { href: '/jadwal-ibadah', label: 'Jadwal Ibadah', icon: '🗓️' },
  { href: '/reminder-setlist', label: 'Reminder & Setlist', icon: '🎵' },
  { href: '/pelayan', label: 'Data Pelayan', icon: '👥' },
  { href: '/admin/users', label: 'Kelola Akun', icon: '🔑', admin: true },
];

const items = (isAdmin: boolean) => ITEMS.filter((i) => !i.admin || isAdmin);
const on = (p: string, h: string) => p === h || p.startsWith(h + '/');

export function Sidebar({ isAdmin }: { isAdmin: boolean }) {
  const p = usePathname();
  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-1 border-r border-line bg-card p-3 md:flex">
      <div className="flex items-center gap-3 px-2 pb-4 pt-1">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" className="h-10 w-auto" />
        <div className="leading-tight"><b className="text-sm">Koordinasi Pelayan</b><div className="text-xs text-mut">GKT Sinai Batu</div></div>
      </div>
      {items(isAdmin).map((i) => (
        <Link key={i.href} href={i.href}
          className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${on(p, i.href) ? 'bg-accent/25 font-semibold text-violet-200' : 'text-slate-300 hover:bg-white/5'}`}>
          <span>{i.icon}</span>{i.label}
        </Link>
      ))}
    </aside>
  );
}

export function MobileNav({ isAdmin }: { isAdmin: boolean }) {
  const p = usePathname();
  return (
    <nav className="flex gap-2 overflow-x-auto border-b border-line bg-card px-3 py-2 md:hidden">
      {items(isAdmin).map((i) => (
        <Link key={i.href} href={i.href}
          className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs ${on(p, i.href) ? 'bg-accent/30 text-violet-100' : 'border border-line text-slate-300'}`}>
          {i.icon} {i.label}
        </Link>
      ))}
    </nav>
  );
}
