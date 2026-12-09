'use client';
import { deleteService } from '@/app/(app)/jadwal-ibadah/actions';

export default function DeleteButton({ id, label, small }: { id: string; label: string; small?: boolean }) {
  return (
    <form action={deleteService} onSubmit={(e) => { if (!confirm(`Hapus jadwal "${label}"? Semua penugasannya ikut terhapus.`)) e.preventDefault(); }}>
      <input type="hidden" name="id" value={id} />
      <button className={`rounded-xl border border-red-500/40 text-red-300 hover:bg-red-500/10 ${small ? 'px-3 py-1.5 text-sm' : 'px-3 py-2 text-sm'}`}>Hapus</button>
    </form>
  );
}
