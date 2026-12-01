'use client';

import type { SessionInfo, SessionType } from '@ladoumtek/shared';
import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SessionActions } from '../../components/session-actions';
import { apiRequest } from '../../lib/api';
import { useSession } from '../../components/session-provider';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [sessionType, setSessionType] = useState<SessionType>('GENERIC');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { refresh } = useSession();
  const router = useRouter();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiRequest<{ session: SessionInfo }>('/auth/sessions/web', {
        method: 'POST',
        body: JSON.stringify({ username, password, sessionType }),
      });
      const session = await refresh();
      router.push(session?.type === 'ADMINISTRATOR' ? '/animals' : '/feed');
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'La connexion a échoué.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-xl space-y-6 px-6 py-10">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold text-green-950">Connexion</h1>
        <SessionActions />
      </header>
      <form
        className="grid gap-4 rounded-xl border border-green-100 bg-white p-6 shadow-sm"
        onSubmit={submit}
      >
        <label className="grid gap-1 text-sm font-medium">
          Nom d’utilisateur
          <input
            autoComplete="username"
            className="rounded-md border border-slate-300 px-3 py-2"
            onChange={(event) => setUsername(event.target.value)}
            required
            value={username}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Mot de passe à 6 chiffres
          <input
            autoComplete="current-password"
            className="rounded-md border border-slate-300 px-3 py-2"
            inputMode="numeric"
            maxLength={6}
            onChange={(event) => setPassword(event.target.value)}
            pattern="[0-9]{6}"
            required
            type="password"
            value={password}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Profil de session
          <select
            className="rounded-md border border-slate-300 px-3 py-2"
            onChange={(event) =>
              setSessionType(event.target.value as SessionType)
            }
            value={sessionType}
          >
            <option value="GENERIC">Générique</option>
            <option value="SUBSCRIBER">Abonné</option>
            <option value="ADMINISTRATOR">Administrateur</option>
          </select>
        </label>
        {error && (
          <p
            className="rounded-md bg-red-50 px-3 py-2 text-red-800"
            role="alert"
          >
            {error}
          </p>
        )}
        <button
          className="rounded-md bg-green-800 px-5 py-2.5 font-semibold text-white hover:bg-green-900 disabled:opacity-60"
          disabled={saving}
          type="submit"
        >
          {saving ? 'Connexion…' : 'Se connecter'}
        </button>
      </form>
      <p className="text-sm text-slate-700">
        Pas encore de compte ?{' '}
        <Link className="font-medium text-green-800 underline" href="/register">
          Créer un compte
        </Link>
        .{' '}
        <Link className="text-green-800 underline" href="/verify-email">
          Vérifier mon email
        </Link>
      </p>
    </main>
  );
}
