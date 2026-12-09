import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { ROLE_LABEL } from '@/lib/constants';
import ConfirmDelete from '@/components/ConfirmDelete';
import { createUser, deleteUser, resetPassword, toggleActive, updateUser } from './actions';

export default async function UsersPage({ searchParams }: { searchParams: { ok?: string; err?: string } }) {
  const me = await requireAdmin();
  const users = await db.user.findMany({ orderBy: [{ role: 'asc' }, { username: 'asc' }] });
  const adminAktif = users.filter((x) => x.role === 'ADMIN' && x.active).length;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Kelola Akun</h1>
      <p className="text-sm text-mut">Tidak ada pendaftaran publik. Akun PIC Ibadah dibuat di sini oleh Super Admin.</p>
      {searchParams.ok && <p className="rounded-xl bg-emerald/15 px-4 py-2 text-sm text-emerald">{searchParams.ok}</p>}
      {searchParams.err && <p className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300">{searchParams.err}</p>}

      <details className="rounded-2xl border border-line bg-card p-4" open={users.length < 2}>
        <summary className="cursor-pointer font-semibold">+ Tambah akun</summary>
        <form action={createUser} className="mt-3 grid gap-3 sm:grid-cols-2">
          <div><label className="lbl">Nama pengguna</label><input name="username" className="inp" autoCapitalize="none" required /></div>
          <div><label className="lbl">Nama tampilan</label><input name="name" className="inp" required /></div>
          <div><label className="lbl">Kata sandi (min. 8)</label><input name="password" type="password" className="inp" autoComplete="new-password" required /></div>
          <div><label className="lbl">Peran</label>
            <select name="role" className="inp" defaultValue="PIC"><option value="PIC">PIC Ibadah</option><option value="ADMIN">Super Admin</option></select></div>
          <button className="btn sm:col-span-2">Buat akun</button>
        </form>
      </details>

      <div className="space-y-3">
        {users.map((u) => {
          const bolehHapus = u.id !== me.id && !(u.role === 'ADMIN' && u.active && adminAktif <= 1);
          return (
          <div key={u.id} className={`rounded-2xl border border-line bg-card p-4 ${u.active ? '' : 'opacity-60'}`}>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <b>{u.username}</b>
              <span className="rounded-full bg-accent/20 px-2 py-0.5 text-xs text-violet-300">{ROLE_LABEL[u.role]}</span>
              {!u.active && <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-xs text-red-300">Nonaktif</span>}
              {u.id === me.id && <span className="text-xs text-mut">(kamu)</span>}
              <span className="ml-auto text-xs text-mut">
                Login terakhir: {u.lastLoginAt ? u.lastLoginAt.toLocaleString('id-ID') : 'belum pernah'}
              </span>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <form action={updateUser} className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="id" value={u.id} />
                <div><label className="lbl">Nama</label><input name="name" defaultValue={u.name} className="inp w-52" /></div>
                <div><label className="lbl">Peran</label>
                  <select name="role" defaultValue={u.role} className="inp w-36"><option value="PIC">PIC Ibadah</option><option value="ADMIN">Super Admin</option></select></div>
                <button className="btn-o">Simpan</button>
              </form>
              <form action={resetPassword} className="flex items-end gap-2">
                <input type="hidden" name="id" value={u.id} />
                <div><label className="lbl">Sandi baru</label><input name="password" type="password" minLength={8} className="inp w-40" autoComplete="new-password" required /></div>
                <button className="btn-o">Reset</button>
              </form>
              <form action={toggleActive}>
                <input type="hidden" name="id" value={u.id} />
                <button className="btn-o">{u.active ? 'Nonaktifkan' : 'Aktifkan'}</button>
              </form>
              {bolehHapus && (
                <ConfirmDelete action={deleteUser} id={u.id} message={`Yakin ingin menghapus akun ${u.username} secara permanen?`} />
              )}
            </div>
          </div>
          );
        })}
      </div>
    </div>
  );
}
