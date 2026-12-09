import * as XLSX from 'xlsx';
import { requireUser } from '@/lib/auth';

export async function GET() {
  await requireUser();
  const rows = [
    { 'Nama Lengkap': 'Andreas Wijaya', Sapaan: 'Bp.', WhatsApp: '081234567890', Peran: 'Liturgis, Penatua', Status: 'Aktif' },
    { 'Nama Lengkap': 'Ruth Natalia', Sapaan: 'Ibu', WhatsApp: '6281298765432', Peran: 'Singer', Status: 'Aktif' },
  ];
  const info = [
    ['Kolom', 'Isian yang diterima'],
    ['Sapaan', 'Bp., Ibu, Sdra., Sdri., Pdt., Ev., Ls., Pnt.'],
    ['Peran', 'Pembicara, Liturgis, Singer, Pemusik – Keyboard, Pemusik – Guitar, Pemusik – Bass, Pemusik – Drum/Cajon, Penyambut Jemaat, Kolektan, Multimedia, Soundman, Penatua (pisahkan dengan koma)'],
    ['Status', 'Aktif atau Nonaktif'],
    ['WhatsApp', 'Boleh 08xx, 8xx, atau 628xx — otomatis dijadikan 628xx'],
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Pelayan');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(info), 'Petunjuk');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  return new Response(new Uint8Array(buf), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="template-pelayan.xlsx"',
    },
  });
}
