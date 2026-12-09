import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { ROLE_LABEL } from '@/lib/constants';
import NotificationDrawer, { type NotifView } from '@/components/NotificationDrawer';
import { MobileNav, Sidebar } from '@/components/Sidebar';
import { logout } from '../actions';

const fmt = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  const [rows, unread] = await Promise.all([
    db.notification.findMany({ where: { userId: u.id }, orderBy: { createdAt: 'desc' }, take: 40 }),
    db.notification.count({ where: { userId: u.id, readAt: null } }),
  ]);
  const items: NotifView[] = rows.map((n) => ({ id: n.id, type: n.type, title: n.title, body: n.body, when: fmt.format(n.createdAt), read: !!n.readAt }));
  const isAdmin = u.role === 'ADMIN';
  return (
    <div className="flex min-h-screen">
      <Sidebar isAdmin={isAdmin} />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-bg/90 px-4 py-3 backdrop-blur">
          <form action="/pelayan" className="flex-1">
            <input name="q" className="inp max-w-md" placeholder="Cari pelayan / jadwal…" />
          </form>
          <NotificationDrawer items={items} unread={unread} />
          <div className="hidden text-right text-xs sm:block"><b className="text-sm">{u.name}</b><div className="text-mut">{ROLE_LABEL[u.role]}</div></div>
          <form action={logout}><button className="btn-o">Keluar</button></form>
        </header>
        <MobileNav isAdmin={isAdmin} />
        <main className="mx-auto max-w-6xl p-4">{children}</main>
      </div>
    </div>
  );
}
