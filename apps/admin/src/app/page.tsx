import Link from 'next/link';
import { SessionActions } from '../components/session-actions';
import { TechnicalAdminLink } from '../components/technical-admin-link';

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center gap-4 px-8">
      <p className="text-sm font-semibold uppercase tracking-widest text-green-800">
        Administration
      </p>
      <h1 className="text-4xl font-bold text-green-950">LADOUMTEK</h1>
      <p className="text-lg text-slate-700">Gestion de l&apos;élevage</p>
      <SessionActions />
      <nav className="mt-4 flex flex-wrap gap-4">
        <Link
          className="w-fit rounded-md bg-green-800 px-5 py-3 font-semibold text-white hover:bg-green-900"
          href="/animals"
        >
          Ouvrir le registre des animaux
        </Link>
        <Link
          className="w-fit rounded-md border border-green-800 px-5 py-3 font-semibold text-green-900 hover:bg-green-50"
          href="/sheepfolds"
        >
          Gérer les bergeries
        </Link>
        <Link
          className="w-fit rounded-md border border-green-800 px-5 py-3 font-semibold text-green-900 hover:bg-green-50"
          href="/feed"
        >
          Fil public
        </Link>
        <TechnicalAdminLink />
      </nav>
    </main>
  );
}
