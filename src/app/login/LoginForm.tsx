'use client';
import { useState } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import { login } from './actions';

function Submit() {
  const { pending } = useFormStatus();
  return <button className="btn mt-4 w-full" disabled={pending}>{pending ? 'Memeriksa…' : 'Masuk'}</button>;
}

export default function LoginForm() {
  const [state, action] = useFormState(login, undefined);
  const [show, setShow] = useState(false);
  return (
    <form action={action} className="rounded-3xl border border-line bg-card p-6 text-left shadow-xl">
      <h2 className="mb-3 text-lg font-semibold">Masuk</h2>
      <label className="lbl" htmlFor="u">Nama pengguna</label>
      <input id="u" name="username" className="inp" autoComplete="username" autoCapitalize="none" placeholder="nama pengguna" />
      <label className="lbl mt-3" htmlFor="p">Kata sandi</label>
      <div className="relative">
        <input id="p" name="password" type={show ? 'text' : 'password'} className="inp pr-16" autoComplete="current-password" placeholder="kata sandi" />
        <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-2.5 text-xs font-semibold text-emerald">
          {show ? 'Sembunyi' : 'Lihat'}
        </button>
      </div>
      {state?.error && <p className="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{state.error}</p>}
      <Submit />
      <p className="mt-4 border-t border-line pt-3 text-center text-xs text-mut">Belum punya akun? Minta Super Admin membuatkan.</p>
    </form>
  );
}
