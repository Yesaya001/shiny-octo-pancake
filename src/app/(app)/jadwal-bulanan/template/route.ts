import { requireUser } from '@/lib/auth';
import { buildTemplate } from '@/lib/schedule-xlsx';

export async function GET() {
  await requireUser();
  return new Response(new Uint8Array(buildTemplate()), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="template-jadwal-ibadah.xlsx"',
    },
  });
}
