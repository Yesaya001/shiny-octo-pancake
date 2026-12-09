import { NextRequest, NextResponse } from 'next/server';
import { readToken } from '@/lib/token';

// Semua halaman dilindungi kecuali login, halaman publik /setlist (Fase 4), file audio publik /uploads, dan aset.
export async function middleware(req: NextRequest) {
  const s = await readToken(req.cookies.get('sid')?.value);
  if (!s) return NextResponse.redirect(new URL('/login', req.url));
  return NextResponse.next();
}
export const config = { matcher: ['/((?!login|setlist|uploads|_next|logo\\.png|favicon\\.ico).*)'] };
