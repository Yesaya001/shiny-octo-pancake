import * as XLSX from 'xlsx';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ROLE_LABEL } from '@/lib/constants';

export async function GET() {
  await requireUser();
  const list = await db.servant.findMany({ include: { roles: true }, orderBy: { fullName: 'asc' } });
  const rows = list.map((p) => ({
    'Nama Lengkap': p.fullName, Sapaan: p.salutation, WhatsApp: p.whatsapp,
    Peran: p.roles.map((r) => ROLE_LABEL[r.role] ?? r.role).join(', '), Status: p.active ? 'Aktif' : 'Nonaktif',
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Pelayan');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  return new Response(new Uint8Array(buf), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="data-pelayan.xlsx"',
    },
  });
}
