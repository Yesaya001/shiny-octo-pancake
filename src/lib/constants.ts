export const SERVANT_ROLES = [
  'PEMBICARA', 'LITURGIS', 'SINGER', 'KEYBOARD', 'GUITAR', 'BASS', 'DRUM',
  'PENYAMBUT', 'KOLEKTAN', 'MULTIMEDIA', 'SOUNDMAN', 'PENATUA',
] as const;
export type ServantRoleCode = (typeof SERVANT_ROLES)[number];

export const ROLE_LABEL: Record<string, string> = {
  ADMIN: 'Super Admin', PIC: 'PIC Ibadah',
  PEMBICARA: 'Pembicara', LITURGIS: 'Liturgis', SINGER: 'Singer',
  KEYBOARD: 'Pemusik – Keyboard', GUITAR: 'Pemusik – Guitar', BASS: 'Pemusik – Bass', DRUM: 'Pemusik – Drum/Cajon',
  PENYAMBUT: 'Penyambut Jemaat', KOLEKTAN: 'Kolektan', MULTIMEDIA: 'Multimedia', SOUNDMAN: 'Soundman', PENATUA: 'Penatua',
};
export const SALUTATIONS = ['Bp.', 'Ibu', 'Sdra.', 'Sdri.', 'Pdt.', 'Ev.', 'Ls.', 'Pnt.'] as const;
export const SESSIONS = { KU1: 'Ibadah Umum I', KU2: 'Ibadah Umum II', KHUSUS: 'Ibadah Khusus' } as const;
