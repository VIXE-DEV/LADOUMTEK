'use client';

import type { AnimalInput, AnimalRecord, AnimalSex } from '@ladoumtek/shared';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { AuthGate } from '../../components/auth-gate';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
const EMPTY_FORM = {
  earTag: '',
  name: '',
  sex: 'FEMALE' as AnimalSex,
  birthDate: '',
};

type AnimalForm = typeof EMPTY_FORM;

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Une erreur inattendue est survenue.';
}

async function getResponseError(response: Response): Promise<string> {
  const body = await response.text();
  if (!body) {
    return `La requête a échoué (${response.status}).`;
  }

  try {
    const parsed: unknown = JSON.parse(body);
    if (typeof parsed === 'object' && parsed !== null && 'message' in parsed) {
      const message = parsed.message;
      if (typeof message === 'string') {
        return message;
      }
      if (Array.isArray(message)) {
        return message.join(', ');
      }
    }
  } catch (error) {
    if (!(error instanceof SyntaxError)) {
      throw error;
    }
  }

  return body;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}/api/animals${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });
  if (!response.ok) {
    throw new Error(await getResponseError(response));
  }
  return (await response.json()) as T;
}

function AnimalsRegistry() {
  const [animals, setAnimals] = useState<AnimalRecord[]>([]);
  const [form, setForm] = useState<AnimalForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAnimals = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setAnimals(await request<AnimalRecord[]>(''));
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnimals();
  }, [loadAnimals]);

  function startEditing(animal: AnimalRecord) {
    setEditingId(animal.id);
    setForm({
      earTag: animal.earTag,
      name: animal.name ?? '',
      sex: animal.sex,
      birthDate: animal.birthDate ?? '',
    });
    setError(null);
  }

  function resetForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    const payload: AnimalInput = {
      earTag: form.earTag.trim(),
      name: form.name.trim() || null,
      sex: form.sex,
      birthDate: form.birthDate || null,
    };

    try {
      await request<AnimalRecord>(editingId ? `/${editingId}` : '', {
        method: editingId ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      });
      resetForm();
      await loadAnimals();
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl space-y-8 px-6 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-green-800">
            Administration
          </p>
          <h1 className="mt-2 text-3xl font-bold text-green-950">
            Registre des animaux
          </h1>
        </div>
        <a className="font-medium text-green-800 underline" href="/">
          Accueil
        </a>
      </header>

      <section className="rounded-xl border border-green-100 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-semibold text-green-950">
          {editingId ? 'Modifier une fiche' : 'Enregistrer un animal'}
        </h2>
        <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={submitForm}>
          <label className="grid gap-1 text-sm font-medium">
            Numéro de boucle *
            <input
              className="rounded-md border border-slate-300 px-3 py-2"
              maxLength={64}
              onChange={(event) =>
                setForm({ ...form, earTag: event.target.value })
              }
              required
              value={form.earTag}
            />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Nom (facultatif)
            <input
              className="rounded-md border border-slate-300 px-3 py-2"
              maxLength={120}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
              value={form.name}
            />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Sexe *
            <select
              className="rounded-md border border-slate-300 px-3 py-2"
              onChange={(event) =>
                setForm({ ...form, sex: event.target.value as AnimalSex })
              }
              value={form.sex}
            >
              <option value="FEMALE">Femelle</option>
              <option value="MALE">Mâle</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Date de naissance (facultative)
            <input
              className="rounded-md border border-slate-300 px-3 py-2"
              onChange={(event) =>
                setForm({ ...form, birthDate: event.target.value })
              }
              type="date"
              value={form.birthDate}
            />
          </label>
          <div className="flex flex-wrap gap-3 sm:col-span-2">
            <button
              className="rounded-md bg-green-800 px-5 py-2.5 font-semibold text-white hover:bg-green-900 disabled:opacity-60"
              disabled={saving}
              type="submit"
            >
              {saving
                ? 'Enregistrement…'
                : editingId
                  ? 'Enregistrer les modifications'
                  : 'Ajouter à la liste'}
            </button>
            {editingId && (
              <button
                className="rounded-md border border-slate-300 px-5 py-2.5 font-semibold text-slate-700"
                onClick={resetForm}
                type="button"
              >
                Annuler
              </button>
            )}
          </div>
        </form>
      </section>

      {error && (
        <p
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-red-800"
          role="alert"
        >
          {error}
        </p>
      )}

      <section className="overflow-hidden rounded-xl border border-green-100 bg-white shadow-sm">
        <div className="border-b border-green-100 px-6 py-4">
          <h2 className="text-xl font-semibold text-green-950">
            Animaux enregistrés
          </h2>
        </div>
        {loading ? (
          <p className="px-6 py-8 text-slate-600" role="status">
            Chargement des animaux…
          </p>
        ) : animals.length === 0 ? (
          <p className="px-6 py-8 text-slate-600">
            Aucun animal enregistré pour le moment.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-green-50 text-green-950">
                <tr>
                  <th className="px-6 py-3 font-semibold">Boucle</th>
                  <th className="px-6 py-3 font-semibold">Nom</th>
                  <th className="px-6 py-3 font-semibold">Sexe</th>
                  <th className="px-6 py-3 font-semibold">Naissance</th>
                  <th className="px-6 py-3 font-semibold">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {animals.map((animal) => (
                  <tr key={animal.id}>
                    <td className="px-6 py-4 font-medium">{animal.earTag}</td>
                    <td className="px-6 py-4">{animal.name ?? '—'}</td>
                    <td className="px-6 py-4">
                      {animal.sex === 'FEMALE' ? 'Femelle' : 'Mâle'}
                    </td>
                    <td className="px-6 py-4">{animal.birthDate ?? '—'}</td>
                    <td className="px-6 py-4 text-right">
                      <button
                        className="font-semibold text-green-800 underline"
                        onClick={() => startEditing(animal)}
                        type="button"
                      >
                        Modifier
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

export default function AnimalsPage() {
  return (
    <AuthGate>
      <AnimalsRegistry />
    </AuthGate>
  );
}
