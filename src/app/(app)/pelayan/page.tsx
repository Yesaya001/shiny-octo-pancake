import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ROLE_LABEL, SERVANT_ROLES } from '@/lib/constants';
import { waLink } from '@/lib/wa';
import ConfirmDelete from '@/components/ConfirmDelete';
import { deleteServant, importServants, toggleServant } from './actions';
import ServantForm from './ServantForm';

type SP = { q?: string; role?: string; status?: string; edit?: string; new?: string; ok?: string; err?: string };

export default async function PelayanPage({ searchParams }: { searchParams: SP }) {
  await requireUser();
  const q = (searchParams.q ?? '').trim(), role = searchParams.role ?? '', status = searchParams.status ?? '';
  const where: Prisma.ServantWhereInput = {
    ...(q ? { OR: [{ fullName: { contains: q } }, { whatsapp: { contains: q } }] } : {}),
    ...(role ? { roles: { some: { role } } } : {}),
    ...(status === 'aktif' ? { active: true } : status === 'nonaktif' ? { active: false } : {}),
  };
  const [list, total, editing] = await Promise.all([
    db.servant.findMany({ where, include: { roles: true }, orderBy: { fullName: 'asc' } }),
    db.servant.count(),
    searchParams.edit ? db.servant.findUnique({ where: { id: searchParams.edit }, include: { roles: true } }) : null,
  ]);
  const showForm = !!searchParams.new || !!editing;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div><h1 className="text-2xl font-semibold">Data Pelayan</h1><p className="text-sm text-mut">{total} pelayan terdaftar</p></div>
        <div className="ml-auto flex flex-wrap gap-2">
          <a href="/pelayan/template" className="btn-o">Unduh template</a>
          <a href="/pelayan/export" className="btn-o">Export Excel</a>
          <Link href="/pelayan?new=1" className="btn">+ Tambah pelayan</Link>
        </div>
      </div>
      {searchParams.ok && <p className="rounded-xl bg-emerald/15 px-4 py-2 text-sm text-emerald">{searchParams.ok}</p>}
      {searchParams.err && <p className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300">{searchParams.err}</p>}

      {showForm && (
        <ServantForm key={editing?.id ?? 'new'} init={editing
          ? { id: editing.id, salutation: editing.salutation, fullName: editing.fullName, whatsapp: editing.whatsapp, roles: editing.roles.map((r) => r.role), active: editing.active }
          : { salutation: '', fullName: '', whatsapp: '', roles: [], active: true }} />
      )}

      <details className="rounded-2xl border border-line bg-card p-4">
        <summary className="cursor-pointer font-semibold">Import dari Excel / CSV</summary>
        <form action={importServants} className="mt-3 flex flex-wrap items-center gap-3">
          <input type="file" name="file" accept=".xlsx,.xls,.csv" className="text-sm" required />
          <button className="btn">Import</button>
          <span className="text-xs text-mut">Kolom: Nama Lengkap, Sapaan, WhatsApp, Peran (pisahkan koma), Status. Nama atau nomor yang sudah ada diperbarui.</span>
        </form>
      </details>

      <form className="grid gap-2 sm:grid-cols-[1fr_200px_150px_auto]">
        <input name="q" defaultValue={q} className="inp" placeholder="Cari nama atau nomor…" />
        <select name="role" defaultValue={role} className="inp"><option value="">Semua peran</option>{SERVANT_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
        <select name="status" defaultValue={status} className="inp"><option value="">Semua status</option><option value="aktif">Aktif</option><option value="nonaktif">Nonaktif</option></select>
        <button className="btn-o">Terapkan</button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-line bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-xs uppercase text-mut">
            <tr><th className="p-3">Nama</th><th className="p-3">WhatsApp</th><th className="p-3">Peran</th><th className="p-3">Status</th><th className="p-3" /></tr>
          </thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id} className={`border-b border-line/60 ${p.active ? '' : 'opacity-60'}`}>
                <td className="p-3 font-medium">{[p.salutation, p.fullName].filter(Boolean).join(' ')}</td>
                <td className="p-3">{p.whatsapp ? <a className="text-emerald hover:underline" href={waLink(p.whatsapp)} target="_blank" rel="noopener noreferrer">+{p.whatsapp}</a> : <span className="text-mut">—</span>}</td>
                <td className="p-3"><div className="flex flex-wrap gap-1">{p.roles.map((r) => <span key={r.id} className="rounded-full bg-accent/20 px-2 py-0.5 text-xs text-violet-200">{ROLE_LABEL[r.role] ?? r.role}</span>)}</div></td>
                <td className="p-3"><span className={`rounded-full px-2 py-0.5 text-xs ${p.active ? 'bg-emerald/20 text-emerald' : 'bg-red-500/20 text-red-300'}`}>{p.active ? 'Aktif' : 'Nonaktif'}</span></td>
                <td className="p-3"><div className="flex justify-end gap-2">
                  <Link href={`/pelayan?edit=${p.id}`} className="btn-o">Ubah</Link>
                  <form action={toggleServant}><input type="hidden" name="id" value={p.id} /><button className="btn-o">{p.active ? 'Nonaktifkan' : 'Aktifkan'}</button></form>
                  <ConfirmDelete action={deleteServant} id={p.id} message={`Yakin ingin menghapus data pelayan ${p.fullName}? Slot jadwal yang ia isi akan menjadi kosong.`} />
                </div></td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={5} className="p-8 text-center text-mut">Tidak ada pelayan yang cocok.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
