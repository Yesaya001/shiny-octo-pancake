// Pembuat berkas Excel jadwal: sheet "Matriks" (tampilan) + sheet "Data" (format impor, satu baris per ibadah).
import * as XLSX from 'xlsx';
import { buildMatrix, fmtShort, positions, type SView } from './schedule';

export const DATA_HEADERS = [
  'Tanggal', 'Sesi', 'Jam', 'Tema', 'Warna Stola', 'Ayat', 'Introitus', 'PHB', 'Keterangan',
  'Pembicara', 'Liturgis', 'Singer', 'Keyboard', 'Guitar', 'Bass', 'Drum', 'Penyambut', 'Kolektan', 'Multimedia', 'Soundman', 'Penatua', 'PIC',
] as const;

export function dataRow(s: SView): Record<string, string> {
  const ps = positions(s);
  const names = (f: (p: (typeof ps)[number]) => boolean) => ps.filter((p) => f(p) && p.name).map((p) => p.name).join(', ');
  const inst = (i: string) => names((p) => p.key.startsWith(`PEMUSIK:${i}:`));
  const role = (r: string) => names((p) => p.role === r);
  return {
    Tanggal: s.date, Sesi: s.session, Jam: s.time, Tema: s.theme, 'Warna Stola': s.stole ?? '', Ayat: s.verse, Introitus: s.introitus, PHB: s.phb, Keterangan: s.note,
    Pembicara: role('PEMBICARA'), Liturgis: role('LITURGIS'), Singer: role('SINGER'),
    Keyboard: inst('KEYBOARD'), Guitar: inst('GUITAR'), Bass: inst('BASS'), Drum: inst('DRUM'),
    Penyambut: role('PENYAMBUT'), Kolektan: role('KOLEKTAN'), Multimedia: role('MULTIMEDIA'), Soundman: role('SOUNDMAN'), Penatua: role('PENATUA'), PIC: s.picName ?? '',
  };
}

export function buildWorkbook(month: string, services: SView[]): Buffer {
  const m = buildMatrix(month, services);
  const head1 = ['', ...m.cols.map((c) => fmtShort(c.date))];
  const head2 = ['', ...m.cols.map((c) => `${c.session === 'KU1' ? 'KU 1' : c.session === 'KU2' ? 'KU 2' : 'Khusus'}${c.time ? ` ${c.time}` : ''}`)];
  const aoa = [
    [m.title], head1, head2,
    ...m.info.map((r) => [r.label, ...r.cells]),
    ...m.rows.map((r) => [r.label, ...r.cells.map((c) => c ?? '')]),
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [{ wch: 18 }, ...m.cols.map(() => ({ wch: 24 }))];
  const wd = XLSX.utils.json_to_sheet(services.map(dataRow), { header: [...DATA_HEADERS] });
  wd['!cols'] = DATA_HEADERS.map(() => ({ wch: 20 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Matriks');
  XLSX.utils.book_append_sheet(wb, wd, 'Data');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}

export function buildTemplate(): Buffer {
  const ex = {
    Tanggal: '2026-12-27', Sesi: 'KU1', Jam: '07:00', Tema: 'Contoh tema', 'Warna Stola': 'Putih', Ayat: 'Lukas 2:1-14', Introitus: '', PHB: '', Keterangan: '',
    Pembicara: 'Pdt. Yosef Kristanto', Liturgis: 'Ibu Elisabet Wulandari', Singer: 'Ibu Rahel Anindita, Sdri. Ester Maharani', Keyboard: 'Bp. Jonathan Adi', Guitar: 'Sdra. Yesaya Santoso',
    Bass: 'Sdra. Yoel Mintaraga', Drum: 'Sdra. Timotius Aji', Penyambut: 'Sdra. Lukas Hadi, Sdri. Charista Florencia', Kolektan: 'Sdra. Nathanael Eko',
    Multimedia: 'Sdri. Febe Lestari', Soundman: 'Sdra. Andre Setiawan', Penatua: 'Pnt. Diki Andika', PIC: 'Bp. Andreas (PIC KU 1)',
  };
  const ws = XLSX.utils.json_to_sheet([ex], { header: [...DATA_HEADERS] });
  ws['!cols'] = DATA_HEADERS.map(() => ({ wch: 22 }));
  const note = XLSX.utils.aoa_to_sheet([
    ['Petunjuk pengisian'],
    ['Tanggal: yyyy-mm-dd atau dd/mm/yyyy. Sesi: KU1, KU2, atau KHUSUS.'],
    ['Nama pelayan harus sama dengan Data Pelayan (sapaan boleh dihilangkan). Beberapa nama dipisahkan koma.'],
    ['Jadwal dengan tanggal + sesi yang sudah ada akan diperbarui; yang belum ada akan dibuat.'],
    ['Kolom yang dikosongkan pada jadwal yang sudah ada akan mengosongkan slot tersebut.'],
  ]);
  note['!cols'] = [{ wch: 100 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data');
  XLSX.utils.book_append_sheet(wb, note, 'Petunjuk');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}
