import LoginForm from './LoginForm';

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4 py-10 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="Logo GKT Sinai Batu" className="mx-auto mb-3 h-28 w-auto" />
      <h1 className="text-xl font-semibold">Koordinasi Pelayan Ibadah</h1>
      <p className="mb-5 text-xs uppercase tracking-[0.2em] text-mut">GKT Sinai Batu</p>
      <LoginForm />
    </main>
  );
}
