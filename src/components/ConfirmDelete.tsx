'use client';

/** Tombol Hapus merah dengan konfirmasi sebelum server action dijalankan. */
export default function ConfirmDelete({ action, id, message }: { action: (fd: FormData) => void | Promise<void>; id: string; message: string }) {
  return (
    <form action={action} onSubmit={(e) => { if (!confirm(message)) e.preventDefault(); }}>
      <input type="hidden" name="id" value={id} />
      <button className="rounded-xl border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-sm text-red-300 hover:bg-red-500/25">Hapus</button>
    </form>
  );
}
