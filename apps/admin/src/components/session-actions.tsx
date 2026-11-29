'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useSession } from './session-provider';

export function SessionActions() {
  const { session, logout } = useSession();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  if (!session?.account) {
    return (
      <nav className="flex flex-wrap gap-4">
        <Link className="font-medium text-green-800 underline" href="/login">
          Connexion
        </Link>
        <Link className="font-medium text-green-800 underline" href="/register">
          Créer un compte
        </Link>
      </nav>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <span className="text-sm text-slate-700">
        {session.account.username} — {session.type}
      </span>
      <button
        className="font-medium text-green-800 underline"
        onClick={() => {
          void logout()
            .then(() => router.push('/login'))
            .catch((logoutError: unknown) =>
              setError(
                logoutError instanceof Error
                  ? logoutError.message
                  : 'La déconnexion a échoué.',
              ),
            );
        }}
        type="button"
      >
        Déconnexion
      </button>
      {error && (
        <p className="basis-full text-sm text-red-800" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
