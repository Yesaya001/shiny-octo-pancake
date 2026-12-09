import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { formInit } from '@/lib/schedule';
import { loadPicOptions, loadServantOptions, takenKeys } from '@/lib/schedule-db';
import ServiceForm from '@/components/ServiceForm';

export default async function NewService({ searchParams }: { searchParams: { date?: string; session?: string; err?: string } }) {
  const user = await requireUser();
  const [servants, pics, taken] = await Promise.all([loadServantOptions(), loadPicOptions(), takenKeys()]);
  const init = { ...formInit(null, searchParams), picId: user.role === 'PIC' ? user.id : '' };
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3"><h1 className="text-2xl font-semibold">Jadwal Baru</h1><Link href="/jadwal-ibadah" className="btn-o ml-auto">Kembali</Link></div>
      {searchParams.err && <p className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300">{searchParams.err}</p>}
      <ServiceForm init={init} servants={servants} pics={pics} taken={taken} />
    </div>
  );
}
