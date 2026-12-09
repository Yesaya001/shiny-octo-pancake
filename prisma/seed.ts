import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const db = new PrismaClient();

async function main() {
  const users = [
    { username: 'admin', name: 'Sekretariat', role: 'ADMIN', pw: process.env.SEED_ADMIN_PASSWORD ?? 'Ganti-Saya-123', active: true },
    { username: 'pic.ku1', name: 'Bp. Andreas (PIC KU 1)', role: 'PIC', pw: 'PicSinai123', active: true },
    { username: 'pic.ku2', name: 'Ibu Ruth (PIC KU 2)', role: 'PIC', pw: 'PicSinai123', active: true },
    { username: 'pic.lama', name: 'Sdr. Yohanes (PIC lama)', role: 'PIC', pw: 'PicSinai123', active: false },
  ];
  for (const u of users) {
    await db.user.upsert({
      where: { username: u.username },
      update: {},
      create: { username: u.username, name: u.name, role: u.role, active: u.active, passwordHash: await bcrypt.hash(u.pw, 10) },
    });
  }
  if ((await db.servant.count()) === 0) {
    const L: [string, string, string, string[]][] = [
      ['Pdt.', 'Yosef Kristanto', '081330010001', ['PEMBICARA']],
      ['Ev.', 'Daniel Mahardika', '081330010002', ['PEMBICARA']],
      ['Ls.', 'Dedy Prasetya', '081330010003', ['PEMBICARA', 'LITURGIS']],
      ['Ibu', 'Elisabet Wulandari', '081330010004', ['LITURGIS']],
      ['Sdra.', 'Gamaliel Pratama', '081330010005', ['LITURGIS', 'MULTIMEDIA']],
      ['Ibu', 'Rahel Anindita', '081330010006', ['SINGER']],
      ['Sdra.', 'Yesaya Santoso', '081330010007', ['SINGER', 'GUITAR']],
      ['Sdri.', 'Ester Maharani', '081330010008', ['SINGER']],
      ['Pnt.', 'Hendra Kusuma', '081330010009', ['SINGER', 'PENATUA']],
      ['Bp.', 'Jonathan Adi', '081330010010', ['KEYBOARD']],
      ['Sdra.', 'Yoel Mintaraga', '081330010011', ['BASS']],
      ['Sdra.', 'Timotius Aji', '081330010012', ['DRUM']],
      ['Sdri.', 'Febe Lestari', '081330010013', ['MULTIMEDIA']],
      ['Sdra.', 'Andre Setiawan', '081330010014', ['SOUNDMAN']],
      ['Sdra.', 'Lukas Hadi', '081330010015', ['PENYAMBUT', 'KOLEKTAN']],
      ['Sdri.', 'Charista Florencia', '081330010016', ['PENYAMBUT']],
      ['Sdra.', 'Nathanael Eko', '081330010017', ['KOLEKTAN']],
      ['Pnt.', 'Diki Andika', '081330010018', ['PENATUA']],
      ['Pnt.', 'Gatot Wicaksono', '081330010019', ['PENATUA']],
      ['Sdri.', 'Tasia Maharani', '081330010020', ['SINGER']],
    ];
    for (const [i, [sal, name, hp, roles]] of L.entries()) {
      await db.servant.create({
        data: { salutation: sal, fullName: name, whatsapp: '62' + hp.slice(1), active: i !== 19, roles: { create: roles.map((role) => ({ role })) } },
      });
    }
  }
  if ((await db.notification.count()) === 0) {
    const N: [string, string, string][] = [
      ['JADWAL', 'Jadwal 13 Desember 2026 dirilis', 'KU 1 & KU 2 sudah diisi oleh PIC.'],
      ['TUKAR', 'Pergantian pelayan', 'Singer KU 2 digantikan Ester Maharani (berhalangan hadir).'],
      ['LATIHAN', 'Jadwal latihan ditetapkan', 'Rabu 09 Des 18.30 dan Sabtu 12 Des 16.00 WIB.'],
      ['UBAH', 'Data pelayan diperbarui', 'Nomor WhatsApp Bp. Jonathan Adi diperbarui.'],
      ['JADWAL', 'Ada 1 slot belum terisi', 'Kolektan KU 2 masih kosong untuk 20 Desember.'],
    ];
    for (const u of await db.user.findMany({ where: { active: true } }))
      for (const [i, [type, title, body]] of N.entries())
        await db.notification.create({ data: { userId: u.id, type, title, body, readAt: i > 3 ? new Date() : null, createdAt: new Date(Date.now() - i * 3600e3) } });
  }
  // ---------- Fase 3: 4 jadwal ibadah contoh (Desember 2026) ----------
  // Aman dijalankan berulang: hanya membuat jadwal (tanggal + sesi) yang belum ada, tanpa menyentuh data lain.
  {
    const sv = async (name: string | null) => (name ? (await db.servant.findFirst({ where: { fullName: name } }))?.id ?? null : null);
    const pic = async (username: string) => (await db.user.findUnique({ where: { username } }))?.id ?? null;
    type Plan = {
      date: string; session: 'KU1' | 'KU2'; time: string; theme: string; stole: string; verse: string; introitus: string; phb: string; note: string;
      pic: string; pembicara: string; liturgis: string; singers: string[]; pemusik: [string, string | null][];
      penyambut: (string | null)[]; kolektan: (string | null)[]; multimedia: string; soundman: string; penatua: string;
    };
    const plans: Plan[] = [
      {
        date: '2026-12-13', session: 'KU1', time: '07:00', theme: 'Sukacita Menantikan Sang Juruselamat', stole: 'Merah Muda', verse: 'Filipi 4:4-7',
        introitus: 'Bersukacitalah senantiasa dalam Tuhan', phb: 'Hidup dalam sukacita dan kelemahlembutan', note: 'Adven III',
        pic: 'pic.ku1', pembicara: 'Yosef Kristanto', liturgis: 'Elisabet Wulandari', singers: ['Rahel Anindita', 'Ester Maharani'],
        pemusik: [['KEYBOARD', 'Jonathan Adi'], ['GUITAR', 'Yesaya Santoso'], ['BASS', 'Yoel Mintaraga'], ['DRUM', 'Timotius Aji']],
        penyambut: ['Lukas Hadi', 'Charista Florencia', null, null], kolektan: ['Nathanael Eko', null, null, null],
        multimedia: 'Febe Lestari', soundman: 'Andre Setiawan', penatua: 'Diki Andika',
      },
      {
        date: '2026-12-13', session: 'KU2', time: '09:30', theme: 'Sukacita Menantikan Sang Juruselamat', stole: 'Merah Muda', verse: 'Filipi 4:4-7',
        introitus: 'Bersukacitalah senantiasa dalam Tuhan', phb: 'Hidup dalam sukacita dan kelemahlembutan', note: 'Adven III',
        pic: 'pic.ku2', pembicara: 'Daniel Mahardika', liturgis: 'Dedy Prasetya', singers: ['Ester Maharani', 'Hendra Kusuma'],
        pemusik: [['KEYBOARD', 'Jonathan Adi'], ['GUITAR', 'Yesaya Santoso'], ['BASS', 'Yoel Mintaraga'], ['DRUM', 'Timotius Aji']],
        penyambut: ['Charista Florencia', 'Lukas Hadi', null, null], kolektan: ['Nathanael Eko', null, null, null],
        multimedia: 'Gamaliel Pratama', soundman: 'Andre Setiawan', penatua: 'Gatot Wicaksono',
      },
      {
        date: '2026-12-20', session: 'KU1', time: '07:00', theme: 'Allah Menyertai Kita', stole: 'Ungu', verse: 'Matius 1:18-25',
        introitus: 'Imanuel, Allah beserta kita', phb: 'Menyambut Kristus dengan hati yang taat', note: 'Adven IV',
        pic: 'pic.ku1', pembicara: 'Dedy Prasetya', liturgis: 'Gamaliel Pratama', singers: ['Rahel Anindita', 'Yesaya Santoso'],
        // Contoh sengaja: Yesaya Santoso tercatat sebagai Singer 2 sekaligus Guitar → memicu peringatan bentrok.
        pemusik: [['KEYBOARD', 'Jonathan Adi'], ['GUITAR', 'Yesaya Santoso'], ['BASS', 'Yoel Mintaraga'], ['DRUM', 'Timotius Aji']],
        penyambut: ['Charista Florencia', 'Lukas Hadi', null, null], kolektan: ['Nathanael Eko', null, null, null],
        multimedia: 'Febe Lestari', soundman: 'Andre Setiawan', penatua: 'Hendra Kusuma',
      },
      {
        date: '2026-12-20', session: 'KU2', time: '09:30', theme: 'Allah Menyertai Kita', stole: 'Ungu', verse: 'Matius 1:18-25',
        introitus: 'Imanuel, Allah beserta kita', phb: 'Menyambut Kristus dengan hati yang taat', note: 'Adven IV. Kolektan dan Guitar masih dicari.',
        pic: 'pic.ku2', pembicara: 'Yosef Kristanto', liturgis: 'Elisabet Wulandari', singers: ['Rahel Anindita'],
        pemusik: [['KEYBOARD', 'Jonathan Adi'], ['GUITAR', null], ['BASS', 'Yoel Mintaraga'], ['DRUM', 'Timotius Aji']],
        penyambut: ['Charista Florencia', null, null, null], kolektan: [null, null, null, null],
        multimedia: 'Gamaliel Pratama', soundman: 'Andre Setiawan', penatua: 'Gatot Wicaksono',
      },
    ];
    let dibuat = 0;
    for (const p of plans) {
      const date = new Date(`${p.date}T00:00:00.000Z`);
      if (await db.service.findUnique({ where: { date_session: { date, session: p.session } } })) continue;
      const a: { role: string; slot: number; instrument?: string; servantId: string | null }[] = [];
      a.push({ role: 'PEMBICARA', slot: 1, servantId: await sv(p.pembicara) }, { role: 'LITURGIS', slot: 1, servantId: await sv(p.liturgis) });
      for (const [i, n] of p.singers.entries()) a.push({ role: 'SINGER', slot: i + 1, servantId: await sv(n) });
      for (const [i, [inst, n]] of p.pemusik.entries()) a.push({ role: 'PEMUSIK', slot: i + 1, instrument: inst, servantId: await sv(n) });
      for (const [i, n] of p.penyambut.entries()) a.push({ role: 'PENYAMBUT', slot: i + 1, servantId: await sv(n) });
      for (const [i, n] of p.kolektan.entries()) a.push({ role: 'KOLEKTAN', slot: i + 1, servantId: await sv(n) });
      a.push({ role: 'MULTIMEDIA', slot: 1, servantId: await sv(p.multimedia) }, { role: 'SOUNDMAN', slot: 1, servantId: await sv(p.soundman) }, { role: 'PENATUA', slot: 1, servantId: await sv(p.penatua) });
      const svc = await db.service.create({
        data: {
          date, session: p.session, time: p.time, theme: p.theme, stole: p.stole, verse: p.verse, introitus: p.introitus, phb: p.phb, note: p.note,
          speakerId: await sv(p.pembicara), picId: await pic(p.pic), assignments: { create: a },
        },
        include: { assignments: true },
      });
      dibuat++;
      // Riwayat tukar contoh: Singer 1 KU 2 (13 Des) digantikan Ester Maharani — sesuai notifikasi contoh Fase 2.
      if (p.date === '2026-12-13' && p.session === 'KU2') {
        const slot = svc.assignments.find((x) => x.role === 'SINGER' && x.slot === 1);
        const by = await pic('pic.ku2');
        if (slot && by) await db.swapLog.create({ data: { assignmentId: slot.id, fromServantId: await sv('Rahel Anindita'), toServantId: await sv('Ester Maharani'), reason: 'Berhalangan hadir (sakit)', byUserId: by } });
      }
    }
    if (dibuat) console.log(`Fase 3: ${dibuat} jadwal contoh Desember 2026 ditambahkan.`);
  }

  // ---------- Fase 4: setlist contoh + jadwal latihan untuk KU 1, 13 Desember 2026 ----------
  // Aman dijalankan berulang: hanya mengisi bila belum ada. Link YouTube di bawah sengaja berupa PLACEHOLDER
  // (GANTI_LINK_n) agar tidak menautkan ke video yang salah; ganti dengan ID video asli lewat menu Reminder & Setlist.
  {
    const ku1 = await db.service.findUnique({ where: { date_session: { date: new Date('2026-12-13T00:00:00.000Z'), session: 'KU1' } } });
    if (ku1) {
      if (!ku1.slug) await db.service.update({ where: { id: ku1.id }, data: { slug: 'contoh-ku1-13-des-2026' } });
      if ((await db.setlistSong.count({ where: { serviceId: ku1.id } })) === 0) {
        await db.setlistSong.createMany({
          data: [
            { serviceId: ku1.id, order: 1, title: 'Pujian Pembuka – Sukacita Adven', baseKey: 'G', youtubeUrl: 'https://www.youtube.com/watch?v=GANTI_LINK_1',
              lyrics: 'G        C        D\nBersukacitalah, hai jiwaku\nEm        C        D        G\nTerang-Nya menyinari hati kita\n(lirik contoh, ganti dengan lirik resmi)' },
            { serviceId: ku1.id, order: 2, title: 'Pujian Respon – Terang di Tengah Malam', baseKey: 'D', youtubeUrl: 'https://www.youtube.com/watch?v=GANTI_LINK_2',
              lyrics: '[D]Di tengah malam yang [G]sunyi\n[A]Cahaya-Nya [Bm]datang [G]menyapa\n(lirik contoh, ganti dengan lirik resmi)' },
            { serviceId: ku1.id, order: 3, title: 'Doa Syafaat (instrumental)', baseKey: 'C', youtubeUrl: 'https://www.youtube.com/watch?v=GANTI_LINK_3', lyrics: null },
            { serviceId: ku1.id, order: 4, title: 'Pujian Persembahan – Kupersembahkan', baseKey: 'A', youtubeUrl: 'https://www.youtube.com/watch?v=GANTI_LINK_4',
              lyrics: 'A        D        E\nKupersembahkan hidup ini\nF#m      D        E        A\nUntuk kemuliaan nama-Mu\n(lirik contoh, ganti dengan lirik resmi)' },
            { serviceId: ku1.id, order: 5, title: 'Pujian Penutup – Imanuel Menyertai Kita', baseKey: 'E', youtubeUrl: 'https://www.youtube.com/watch?v=GANTI_LINK_5',
              lyrics: 'E        A        B\nImanuel, Allah beserta kita\nC#m      A        B        E\nKini dan selamanya\n(lirik contoh, ganti dengan lirik resmi)' },
          ],
        });
        console.log('Fase 4: setlist contoh (5 lagu) untuk KU 1, 13 Desember 2026 ditambahkan.');
      }
      if ((await db.rehearsal.count({ where: { serviceId: ku1.id } })) === 0) {
        await db.rehearsal.createMany({
          data: [
            { serviceId: ku1.id, startsAt: new Date('2026-12-09T18:30:00+07:00'), note: 'Latihan rutin' }, // Rabu
            { serviceId: ku1.id, startsAt: new Date('2026-12-12T16:00:00+07:00'), note: 'Latihan rutin' }, // Sabtu
          ],
        });
      }
    }
  }

  console.log('Seed selesai: admin, pic.ku1, pic.ku2, pic.lama (nonaktif)');
}

main().finally(() => db.$disconnect());
