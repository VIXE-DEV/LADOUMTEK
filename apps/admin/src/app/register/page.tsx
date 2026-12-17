'use client';

import type { BreederStatus, RegisterAccountInput } from '@ladoumtek/shared';
import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiRequest } from '../../lib/api';

const INITIAL_FORM: RegisterAccountInput = {
  username: '',
  password: '',
  name: '',
  firstNames: '',
  address: '',
  phone: '',
  email: '',
  professionalSituation: '',
  breederStatus: 'NON_BREEDER',
};

export default function RegisterPage() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiRequest<{ message: string }>('/auth/accounts', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      router.push(
        `/verify-email?username=${encodeURIComponent(form.username)}`,
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'La création du compte a échoué.',
      );
    } finally {
      setSaving(false);
    }
  }

  function update<K extends keyof RegisterAccountInput>(
    key: K,
    value: RegisterAccountInput[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  return (
    <main className="mx-auto min-h-screen max-w-3xl space-y-6 px-6 py-10">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold text-green-950">Créer un compte</h1>
        <Link className="font-medium text-green-800 underline" href="/">
          Accueil
        </Link>
      </header>
      <form
        className="grid gap-4 rounded-xl border border-green-100 bg-white p-6 shadow-sm sm:grid-cols-2"
        onSubmit={submit}
      >
        <label className="grid gap-1 text-sm font-medium">
          Nom d’utilisateur
          <input
            autoComplete="username"
            className="rounded-md border border-slate-300 px-3 py-2"
            maxLength={32}
            minLength={3}
            onChange={(event) => update('username', event.target.value)}
            pattern="[A-Za-z0-9._-]{3,32}"
            required
            value={form.username}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Mot de passe à 6 chiffres
          <input
            autoComplete="new-password"
            className="rounded-md border border-slate-300 px-3 py-2"
            inputMode="numeric"
            maxLength={6}
            onChange={(event) => update('password', event.target.value)}
            pattern="[0-9]{6}"
            required
            type="password"
            value={form.password}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Nom
          <input
            className="rounded-md border border-slate-300 px-3 py-2"
            maxLength={120}
            onChange={(event) => update('name', event.target.value)}
            required
            value={form.name}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Prénom(s)
          <input
            className="rounded-md border border-slate-300 px-3 py-2"
            maxLength={160}
            onChange={(event) => update('firstNames', event.target.value)}
            required
            value={form.firstNames}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium sm:col-span-2">
          Adresse
          <input
            className="rounded-md border border-slate-300 px-3 py-2"
            maxLength={500}
            onChange={(event) => update('address', event.target.value)}
            required
            value={form.address}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Téléphone
          <input
            autoComplete="tel"
            className="rounded-md border border-slate-300 px-3 py-2"
            maxLength={32}
            onChange={(event) => update('phone', event.target.value)}
            required
            value={form.phone}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Adresse email
          <input
            autoComplete="email"
            className="rounded-md border border-slate-300 px-3 py-2"
            maxLength={254}
            onChange={(event) => update('email', event.target.value)}
            required
            type="email"
            value={form.email}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Situation professionnelle
          <input
            className="rounded-md border border-slate-300 px-3 py-2"
            maxLength={120}
            onChange={(event) =>
              update('professionalSituation', event.target.value)
            }
            required
            value={form.professionalSituation}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Statut éleveur
          <select
            className="rounded-md border border-slate-300 px-3 py-2"
            onChange={(event) =>
              update('breederStatus', event.target.value as BreederStatus)
            }
            value={form.breederStatus}
          >
            <option value="NON_BREEDER">Non éleveur</option>
            <option value="PROFESSIONAL">Professionnel</option>
            <option value="AMATEUR">Amateur</option>
          </select>
        </label>
        {error && (
          <p
            className="rounded-md bg-red-50 px-3 py-2 text-red-800 sm:col-span-2"
            role="alert"
          >
            {error}
          </p>
        )}
        <button
          className="rounded-md bg-green-800 px-5 py-2.5 font-semibold text-white hover:bg-green-900 disabled:opacity-60 sm:col-span-2"
          disabled={saving}
          type="submit"
        >
          {saving ? 'Création…' : 'Créer le compte'}
        </button>
      </form>
      <p className="text-sm text-slate-700">
        Déjà inscrit ?{' '}
        <Link className="text-green-800 underline" href="/login">
          Se connecter
        </Link>
      </p>
    </main>
  );
}
