import type { ServantOpt } from '@/lib/schedule-db';

/** Isi <select> pelayan: yang sesuai peran di atas, sisanya di grup "Pelayan lain". */
export default function ServantOptions({ servants, roleCode, mode = 'form' }: { servants: ServantOpt[]; roleCode: string | null; mode?: 'form' | 'swap' }) {
  const mine = servants.filter((s) => roleCode && s.roles.includes(roleCode));
  const other = servants.filter((s) => !(roleCode && s.roles.includes(roleCode)));
  const opt = (s: ServantOpt) => <option key={s.id} value={s.id}>{s.label}{s.active ? '' : ' (nonaktif)'}</option>;
  return (
    <>
      {mode === 'form' ? <option value="">— Belum diisi —</option> : <option value="">Pilih pengganti…</option>}
      {mode === 'swap' && <option value="__empty">— Kosongkan slot —</option>}
      {mine.length > 0 && <optgroup label="Sesuai peran">{mine.map(opt)}</optgroup>}
      {other.length > 0 && <optgroup label={mine.length ? 'Pelayan lain' : 'Pelayan aktif'}>{other.map(opt)}</optgroup>}
    </>
  );
}
