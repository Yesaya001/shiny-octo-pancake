/** Normalkan nomor WhatsApp ke format 628xxxxxxxx (tanpa +, spasi, atau strip). */
export function normWa(v: string): string {
  let d = String(v ?? '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  return d;
}
export const waLink = (wa: string, text = '') => `https://wa.me/${wa}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
