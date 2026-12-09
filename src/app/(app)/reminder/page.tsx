import { redirect } from 'next/navigation';

// Menu lama dipindah ke /reminder-setlist.
export default function Page() {
  redirect('/reminder-setlist');
}
