'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import * as XLSX from 'xlsx';
import { requireUser } from '@/lib/auth';
import { notifyAll } from '@/lib/notify';
import { importScheduleRows } from '@/lib/schedule-import';

const back = (k: 'ok' | 'err', msg: string, m?: string): never => redirect(`/jadwal-bulanan?${m ? `m=${m}&` : ''}${k}=${encodeURIComponent(msg)}`);

export async function importSchedule(fd: FormData) {
  const user = await requireUser();
  const m = String(fd.get('m') ?? '');
  const f = fd.get('file') as { size: number; arrayBuffer: () => Promise<ArrayBuffer>; name?: string } | null;
  if (!f || typeof f.arrayBuffer !== 'function' || !f.size) return back('err', 'Pilih file .xlsx atau .csv dulu.', m);
  if (f.size > 5 * 1024 * 1024) return back('err', 'Ukuran file maksimal 5 MB.', m);
if (!f || typeof f.arrayBuffer !== 'function' || !f.size) return back('err', 'Pilih file .xlsx atau .csv dulu.', m);
if (f.size > 5 * 1024 * 1024) return back('err', 'Ukuran file maksimal 5 MB.', m);
  let rows: Record<string, unknown>[];
  try {
    const wb = XLSX.read(Buffer.from(await f.arrayBuffer()), { type: 'buffer' });
    const sheet = wb.Sheets['Data'] ?? wb.Sheets[wb.SheetNames[0]];
    rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  } catch {
    return back('err', 'File tidak bisa dibaca. Gunakan template yang disediakan.', m);
  }
  if (rows.length > 300) return back('err', 'Maksimal 300 baris per impor.', m);
  const r = await importScheduleRows(rows);
  if (r.created + r.updated > 0) {
    await notifyAll('JADWAL', 'Jadwal diimpor dari Excel', `${r.created} jadwal baru, ${r.updated} diperbarui oleh ${user.name}.`);
    revalidatePath('/jadwal-ibadah'); revalidatePath('/jadwal-bulanan'); revalidatePath('/', 'layout');
  }
  const shown = r.problems.slice(0, 5).join(' ');
  const more = r.problems.length > 5 ? ` (+${r.problems.length - 5} catatan lain)` : '';
  const msg = `Impor selesai: ${r.created} baru, ${r.updated} diperbarui.${shown ? ` Catatan: ${shown}${more}` : ''}`;
  return back(r.created + r.updated ? 'ok' : 'err', r.created + r.updated ? msg : `Tidak ada jadwal yang diimpor. ${shown}`, r.firstMonth ?? m ?? undefined);
}
