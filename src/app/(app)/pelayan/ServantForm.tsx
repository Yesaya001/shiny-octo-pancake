'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ROLE_LABEL, SALUTATIONS, SERVANT_ROLES } from '@/lib/constants';
import { normWa, waLink } from '@/lib/wa';
import { saveServant } from './actions';

export type ServantInit = { id?: string; salutation: string; fullName: string; whatsapp: string; roles: string[]; active: boolean };

export default function ServantForm({ init }: { init: ServantInit }) {
  const [hp, setHp] = useState(init.whatsapp);
  const wa = normWa(hp);
  const nama = [init.salutation, init.fullName].filter(Boolean).join(' ');
  return (
    <form action={saveServant} className="rounded-2xl border border-line bg-card p-4">
      <h2 className="mb-3 font-semibold">{init.id ? 'Ubah pelayan' : 'Tambah pelayan'}</h2>
      {init.id && <input type="hidden" name="id" value={init.id} />}
      <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
        <div><label className="lbl">Sapaan</label>
          <select name="salutation" className="inp" defaultValue={init.salutation}><option value="">—</option>{SALUTATIONS.map((x) => <option key={x}>{x}</option>)}</select></div>
        <div><label className="lbl">Nama lengkap</label><input name="fullName" className="inp" defaultValue={init.fullName} required /></div>
      </div>
      <label className="lbl mt-3">Nomor WhatsApp</label>
      <div className="flex flex-wrap items-center gap-2">
        <input name="whatsapp" className="inp max-w-xs" value={hp} onChange={(e) => setHp(e.target.value)} inputMode="tel" placeholder="0812xxxxxxxx" />
        <span className="text-xs text-mut">{wa ? `Disimpan sebagai ${wa}` : 'Boleh dikosongkan'}</span>
        {wa && <a href={waLink(wa, `Shalom ${nama}, ini tes pesan dari Koordinasi Pelayan Ibadah GKT Sinai Batu.`)} target="_blank" rel="noopener noreferrer" className="btn-o">Tes chat WA</a>}
      </div>
      <label className="lbl mt-3">Peran pelayanan (bisa lebih dari satu)</label>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {SERVANT_ROLES.map((r) => (
          <label key={r} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm">
            <input type="checkbox" name="roles" value={r} defaultChecked={init.roles.includes(r)} className="accent-emerald-500" />{ROLE_LABEL[r]}
          </label>
        ))}
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={init.active} className="accent-emerald-500" />Aktif melayani</label>
      <div className="mt-4 flex gap-2"><button className="btn">Simpan</button><Link href="/pelayan" className="btn-o">Batal</Link></div>
    </form>
  );
}
