'use client';

import type {
  AnimalInput,
  AnimalRecord,
  AnimalSex,
  SheepfoldRecord,
} from '@ladoumtek/shared';
import { FormEvent, Fragment, useCallback, useEffect, useState } from 'react';
import { AuthGate } from '../../components/auth-gate';
import { useSession } from '../../components/session-provider';
import { apiRequest } from '../../lib/api';
import { AnimalWorkflows } from './animal-workflows';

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

function AnimalsRegistry() {
  const { session } = useSession();
  const [animals, setAnimals] = useState<AnimalRecord[]>([]);
  const [sheepfolds, setSheepfolds] = useState<SheepfoldRecord[]>([]);
  const [form, setForm] = useState<AnimalForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedAnimalId, setSelectedAnimalId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canCreateAnimal =
    session?.type === 'ADMINISTRATOR' &&
    !session.account?.roles.includes('ADMIN_TECHNICAL') &&
    session.account?.roles.some((role) =>
      ['ADMIN_LEVEL_1', 'ADMIN_LEVEL_2', 'ADMIN_LEVEL_3'].includes(role),
    );

  const loadAnimals = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextAnimals, nextSheepfolds] = await Promise.all([
        apiRequest<AnimalRecord[]>('/animals'),
        apiRequest<SheepfoldRecord[]>('/sheepfolds'),
      ]);
      setAnimals(nextAnimals);
      setSheepfolds(nextSheepfolds);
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
      await apiRequest<AnimalRecord>(
        editingId ? `/animals/${editingId}` : '/animals',
        {
          method: editingId ? 'PATCH' : 'POST',
          body: JSON.stringify(payload),
        },
      );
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

      {(canCreateAnimal || editingId) && (
        <section className="rounded-xl border border-green-100 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold text-green-950">
            {editingId ? 'Modifier une fiche' : 'Enregistrer un animal'}
          </h2>
          <form
            className="mt-5 grid gap-4 sm:grid-cols-2"
            onSubmit={submitForm}
          >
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
      )}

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
                  <Fragment key={animal.id}>
                    <tr>
                      <td className="px-6 py-4 font-medium">{animal.earTag}</td>
                      <td className="px-6 py-4">{animal.name ?? '—'}</td>
                      <td className="px-6 py-4">
                        {animal.sex === 'FEMALE' ? 'Femelle' : 'Mâle'}
                      </td>
                      <td className="px-6 py-4">{animal.birthDate ?? '—'}</td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex flex-wrap justify-end gap-3">
                          {animal.permissions?.canEdit && (
                            <button
                              className="font-semibold text-green-800 underline"
                              onClick={() => startEditing(animal)}
                              type="button"
                            >
                              Modifier
                            </button>
                          )}
                          <button
                            aria-expanded={selectedAnimalId === animal.id}
                            className="font-semibold text-green-800 underline"
                            onClick={() =>
                              setSelectedAnimalId((current) =>
                                current === animal.id ? null : animal.id,
                              )
                            }
                            type="button"
                          >
                            {selectedAnimalId === animal.id
                              ? 'Fermer les outils J3'
                              : 'Généalogie, album et transferts'}
                          </button>
                        </div>
                      </td>
                    </tr>
                    {selectedAnimalId === animal.id && (
                      <tr>
                        <td className="px-6 py-4" colSpan={5}>
                          <AnimalWorkflows
                            animal={animal}
                            onAnimalChanged={loadAnimals}
                            sheepfolds={sheepfolds}
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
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
    <AuthGate requiredRoles={[]} requireAdministrator={false}>
      <AnimalsRegistry />
    </AuthGate>
  );
}
