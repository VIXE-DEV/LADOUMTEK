'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';

export default function VerifyEmailPage() {
  const [username, setUsername] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const initialUsername = new URLSearchParams(window.location.search).get(
      'username',
    );
    if (initialUsername) {
      setUsername(initialUsername);
    }
  }, []);

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const result = await apiRequest<{ message: string }>(
        '/auth/email-verification',
        { method: 'POST', body: JSON.stringify({ username, code }) },
      );
      setMessage(result.message);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'La vérification a échoué.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const result = await apiRequest<{ message: string }>(
        '/auth/email-verification/resend',
        { method: 'POST', body: JSON.stringify({ username }) },
      );
      setMessage(result.message);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Le renvoi du code a échoué.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-xl space-y-6 px-6 py-10">
      <h1 className="text-3xl font-bold text-green-950">
        Vérifier l’adresse email
      </h1>
      <form
        className="grid gap-4 rounded-xl border border-green-100 bg-white p-6 shadow-sm"
        onSubmit={verify}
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
          Code à 6 chiffres
          <input
            autoComplete="one-time-code"
            className="rounded-md border border-slate-300 px-3 py-2"
            inputMode="numeric"
            maxLength={6}
            onChange={(event) => setCode(event.target.value)}
            pattern="[0-9]{6}"
            required
            value={code}
          />
        </label>
        {message && (
          <p
            className="rounded-md bg-green-50 px-3 py-2 text-green-900"
            role="status"
          >
            {message}
          </p>
        )}
        {error && (
          <p
            className="rounded-md bg-red-50 px-3 py-2 text-red-800"
            role="alert"
          >
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <button
            className="rounded-md bg-green-800 px-5 py-2.5 font-semibold text-white disabled:opacity-60"
            disabled={busy}
            type="submit"
          >
            Vérifier
          </button>
          <button
            className="rounded-md border border-green-800 px-5 py-2.5 font-semibold text-green-900 disabled:opacity-60"
            disabled={busy || !username}
            onClick={() => void resend()}
            type="button"
          >
            Renvoyer le code
          </button>
        </div>
      </form>
      <Link className="text-green-800 underline" href="/login">
        Retour à la connexion
      </Link>
    </main>
  );
}
