import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { monthRange, parseMonth } from '@/lib/schedule';
import { SERVICE_INCLUDE, toView } from '@/lib/schedule-db';
import { buildWorkbook } from '@/lib/schedule-xlsx';

export async function GET(req: Request) {
  await requireUser();
  const month = parseMonth(new URL(req.url).searchParams.get('m') ?? undefined);
  const { start, end } = monthRange(month);
  const rows = await db.service.findMany({ where: { date: { gte: start, lt: end } }, include: SERVICE_INCLUDE, orderBy: [{ date: 'asc' }, { session: 'asc' }] });
  const buf = buildWorkbook(month, rows.map(toView));
  return new Response(new Uint8Array(buf), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="jadwal-ibadah-${month}.xlsx"`,
    },
  });
}
