import Link from 'next/link';
import { monthLabel, shiftMonth } from '@/lib/schedule';

/** `< Sebelumnya`  [pemilih Bulan Tahun]  `Berikutnya >` */
export default function MonthNav({ base, month }: { base: string; month: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link href={`${base}?m=${shiftMonth(month, -1)}`} className="btn-o">&lt; Sebelumnya</Link>
      <form action={base} className="flex items-center gap-2">
        <input type="month" name="m" defaultValue={month} className="inp w-auto" aria-label="Pilih bulan dan tahun" />
        <button className="btn-o">Buka</button>
      </form>
      <Link href={`${base}?m=${shiftMonth(month, 1)}`} className="btn-o">Berikutnya &gt;</Link>
      <b className="ml-1 text-lg">{monthLabel(month)}</b>
    </div>
  );
}
