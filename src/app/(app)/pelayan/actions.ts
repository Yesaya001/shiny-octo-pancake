'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import * as XLSX from 'xlsx';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ROLE_LABEL, SALUTATIONS, SERVANT_ROLES } from '@/lib/constants';
import { normWa } from '@/lib/wa';
import { notifyAll } from '@/lib/notify';

const back = (k: 'ok' | 'err', msg: string, extra = ''): never => redirect(`/pelayan?${k}=${encodeURIComponent(msg)}${extra}`);
const s = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const validRole = (r: string) => (SERVANT_ROLES as readonly string[]).includes(r);

export async function saveServant(fd: FormData) {
  await requireUser();
  const id = s(fd, 'id'), fullName = s(fd, 'fullName'), salutation = s(fd, 'salutation');
  const whatsapp = normWa(s(fd, 'whatsapp'));
  const roles = [...new Set(fd.getAll('roles').map(String).filter(validRole))];
  const active = fd.get('active') === 'on';
  const lagi = id ? `&edit=${id}` : '&new=1';
  if (!fullName) back('err', 'Nama lengkap wajib diisi.', lagi);
  if (whatsapp && !/^62\d{8,13}$/.test(whatsapp)) back('err', 'Nomor WhatsApp tidak valid (contoh 0812xxxxxxx).', lagi);
  const data = { fullName, salutation: (SALUTATIONS as readonly string[]).includes(salutation) ? salutation : '', whatsapp, active };
  if (id) await db.servant.update({ where: { id }, data: { ...data, roles: { deleteMany: {}, create: roles.map((role) => ({ role })) } } });
  else await db.servant.create({ data: { ...data, roles: { create: roles.map((role) => ({ role })) } } });
  revalidatePath('/pelayan');
  back('ok', id ? 'Data pelayan diperbarui.' : 'Pelayan baru ditambahkan.');
}

/** Hapus permanen. Penugasan jadwal yang memakai pelayan ini dikosongkan (SetNull), bukan dihapus. */
export async function deleteServant(fd: FormData) {
  const user = await requireUser();
  const id = s(fd, 'id');
  const v = await db.servant.findUnique({ where: { id } });
  if (!v) return back('err', 'Data pelayan tidak ditemukan.');
  const slot = await db.assignment.count({ where: { servantId: id } });
  const nama = [v.salutation, v.fullName].filter(Boolean).join(' ');
  await db.servant.delete({ where: { id } });
  await notifyAll('UBAH', `Data pelayan dihapus: ${nama}`, `${slot ? `${slot} slot jadwal kini kosong. ` : ''}Dihapus oleh ${user.name}.`);
  revalidatePath('/pelayan');
  revalidatePath('/jadwal-ibadah');
  revalidatePath('/jadwal-bulanan');
  revalidatePath('/', 'layout');
  back('ok', `Data pelayan ${v.fullName} dihapus.`);
}

export async function toggleServant(fd: FormData) {
  await requireUser();
  const v = await db.servant.findUnique({ where: { id: s(fd, 'id') } });
  if (v) await db.servant.update({ where: { id: v.id }, data: { active: !v.active } });
  revalidatePath('/pelayan');
  back('ok', v?.active ? 'Pelayan dinonaktifkan.' : 'Pelayan diaktifkan.');
}

const norm = (v: unknown) => String(v ?? '').trim();
const pick = (row: Record<string, unknown>, ...keys: string[]) => {
  for (const k of Object.keys(row)) if (keys.includes(k.trim().toLowerCase())) return norm(row[k]);
  return '';
};
const ROLE_BY_NAME: Record<string, string> = { pemusik: 'KEYBOARD', penyambut: 'PENYAMBUT' };
for (const r of SERVANT_ROLES) { ROLE_BY_NAME[r.toLowerCase()] = r; ROLE_BY_NAME[ROLE_LABEL[r].toLowerCase()] = r; }

export async function importServants(fd: FormData) {
  await requireUser();
  const f = fd.get('file');
  if (!(f instanceof File) || !f.size) return back('err', 'Pilih file .xlsx atau .csv dulu.');
  let rows: Record<string, unknown>[];
  try {
    const wb = XLSX.read(Buffer.from(await f.arrayBuffer()), { type: 'buffer' });
    rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: '' });
  } catch {
    return back('err', 'File tidak bisa dibaca. Gunakan template yang disediakan.');
  }
  const existing = await db.servant.findMany();
  let baru = 0, ubah = 0, lewat = 0;
  for (const r of rows) {
    const fullName = pick(r, 'nama lengkap', 'nama');
    if (!fullName) { lewat++; continue; }
    const sap = pick(r, 'sapaan'), salutation = SALUTATIONS.find((x) => x.toLowerCase() === sap.toLowerCase()) ?? '';
    const whatsapp = normWa(pick(r, 'whatsapp', 'no. whatsapp', 'no wa', 'hp'));
    const roles = [...new Set(pick(r, 'peran').split(/[,;\n]/).map((x) => ROLE_BY_NAME[x.trim().toLowerCase()]).filter(Boolean))];
    const active = !/^non/i.test(pick(r, 'status'));
    const hit = existing.find((e) => (whatsapp && e.whatsapp === whatsapp) || e.fullName.toLowerCase() === fullName.toLowerCase());
    const data = { fullName, salutation, whatsapp, active };
    if (hit) {
      await db.servant.update({ where: { id: hit.id }, data: { ...data, ...(roles.length ? { roles: { deleteMany: {}, create: roles.map((role) => ({ role })) } } : {}) } });
      ubah++;
    } else {
      existing.push(await db.servant.create({ data: { ...data, roles: { create: roles.map((role) => ({ role })) } } }));
      baru++;
    }
  }
  revalidatePath('/pelayan');
  back('ok', `Import selesai: ${baru} baru, ${ubah} diperbarui${lewat ? `, ${lewat} baris dilewati` : ''}.`);
}
