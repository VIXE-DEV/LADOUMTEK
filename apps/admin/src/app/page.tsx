import Link from 'next/link';

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center gap-4 px-8">
      <p className="text-sm font-semibold uppercase tracking-widest text-green-800">
        Administration
      </p>
      <h1 className="text-4xl font-bold text-green-950">LADOUMTEK</h1>
      <p className="text-lg text-slate-700">Gestion de l&apos;élevage</p>
      <Link
        className="mt-4 w-fit rounded-md bg-green-800 px-5 py-3 font-semibold text-white hover:bg-green-900"
        href="/animals"
      >
        Ouvrir le registre des animaux
      </Link>
    </main>
  );
}
