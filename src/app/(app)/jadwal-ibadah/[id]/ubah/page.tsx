import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { formInit, sessionTitle } from '@/lib/schedule';
import { loadPicOptions, loadServantOptions, loadView, takenKeys } from '@/lib/schedule-db';
import ServiceForm from '@/components/ServiceForm';

export default async function EditService({ params, searchParams }: { params: { id: string }; searchParams: { err?: string } }) {
  await requireUser();
  const v = await loadView(params.id);
  if (!v) notFound();
  const used = v.assignments.map((a) => a.servantId).filter((x): x is string => !!x);
  const [servants, pics, taken] = await Promise.all([loadServantOptions(used), loadPicOptions(v.picId), takenKeys(v.id)]);
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div><h1 className="text-2xl font-semibold">Ubah Jadwal</h1><p className="text-sm text-mut">{sessionTitle(v)}</p></div>
        <Link href={`/jadwal-ibadah/${v.id}`} className="btn-o ml-auto">Kembali</Link>
      </div>
      {searchParams.err && <p className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300">{searchParams.err}</p>}
      <ServiceForm key={v.id} init={formInit(v)} servants={servants} pics={pics} taken={taken} />
    </div>
  );
}
