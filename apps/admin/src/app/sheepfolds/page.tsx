'use client';

import type { SheepfoldDraftRecord, SheepfoldRecord } from '@ladoumtek/shared';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { AuthGate } from '../../components/auth-gate';
import { useSession } from '../../components/session-provider';
import { apiRequest } from '../../lib/api';
import { SheepfoldRolePanel } from './role-panel';

function SheepfoldRegistry() {
  const { session } = useSession();
  const [items, setItems] = useState<SheepfoldRecord[]>([]);
  const [draftsBySheepfold, setDraftsBySheepfold] = useState<
    Record<string, SheepfoldDraftRecord[]>
  >({});
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [moderationReason, setModerationReason] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sheepfolds = await apiRequest<SheepfoldRecord[]>('/sheepfolds');
      const drafts = await Promise.all(
        sheepfolds.map(
          async (sheepfold) =>
            [
              sheepfold.id,
              await apiRequest<SheepfoldDraftRecord[]>(
                `/sheepfolds/${sheepfold.id}/drafts`,
              ),
            ] as const,
        ),
      );
      setItems(sheepfolds);
      setDraftsBySheepfold(Object.fromEntries(drafts));
      setError(null);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : 'Chargement impossible.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const created = await apiRequest<SheepfoldRecord>('/sheepfolds', {
        method: 'POST',
        body: JSON.stringify({ name, address }),
      });
      setName('');
      setAddress('');
      setNotice(
        created.duplicateWarning
          ? 'Fiche créée en attente : un doublon ou une similitude a été signalé à la modération.'
          : 'Fiche créée en attente de modération.',
      );
      await load();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'Création impossible.',
      );
    }
  }

  async function moderate(id: string, status: 'APPROVED' | 'REJECTED') {
    setError(null);
    setNotice(null);
    if (!moderationReason.trim()) {
      setError('Un motif est obligatoire pour toute décision administrative.');
      return;
    }
    try {
      await apiRequest<SheepfoldRecord>(`/sheepfolds/${id}/moderation`, {
        method: 'PATCH',
        body: JSON.stringify({ status, reason: moderationReason.trim() }),
      });
      setModerationReason('');
      setNotice(
        status === 'APPROVED' ? 'Bergerie approuvée.' : 'Bergerie rejetée.',
      );
      await load();
    } catch (moderateError) {
      setError(
        moderateError instanceof Error
          ? moderateError.message
          : 'Modération impossible.',
      );
    }
  }

  async function moderateDraft(
    sheepfoldId: string,
    draftId: string,
    status: 'APPROVED' | 'REJECTED',
  ) {
    setError(null);
    setNotice(null);
    if (!moderationReason.trim()) {
      setError('Un motif est obligatoire pour toute décision administrative.');
      return;
    }
    try {
      await apiRequest<SheepfoldDraftRecord>(
        `/sheepfolds/${sheepfoldId}/drafts/${draftId}/moderation`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status,
            reason: moderationReason.trim(),
          }),
        },
      );
      setModerationReason('');
      setNotice(
        status === 'APPROVED'
          ? 'Modification approuvée et publiée.'
          : 'Modification rejetée.',
      );
      await load();
    } catch (moderateError) {
      setError(
        moderateError instanceof Error
          ? moderateError.message
          : 'Modération impossible.',
      );
    }
  }

  const canModerate =
    session?.type === 'ADMINISTRATOR' &&
    !session.account?.roles.includes('ADMIN_TECHNICAL') &&
    (session.account?.roles.includes('ADMIN_LEVEL_2') ||
      session.account?.roles.includes('ADMIN_LEVEL_3'));
  const canManageScopedRoles = (ownerAccountId: string) =>
    !session?.account?.roles.includes('ADMIN_TECHNICAL') &&
    (session?.account?.id === ownerAccountId ||
      session?.account?.roles.some((role) =>
        ['ADMIN_LEVEL_1', 'ADMIN_LEVEL_2', 'ADMIN_LEVEL_3'].includes(role),
      ));

  return (
    <main className="mx-auto min-h-screen max-w-5xl space-y-8 px-6 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-green-800">
            Administration
          </p>
          <h1 className="mt-2 text-3xl font-bold text-green-950">Bergeries</h1>
        </div>
        <a className="font-medium text-green-800 underline" href="/">
          Accueil
        </a>
      </header>

      <form
        className="grid gap-4 rounded-xl border border-green-100 bg-white p-6 shadow-sm sm:grid-cols-2"
        onSubmit={submit}
      >
        <label className="grid gap-1 text-sm font-medium">
          Nom *
          <input
            className="rounded-md border border-slate-300 px-3 py-2"
            maxLength={160}
            onChange={(event) => setName(event.target.value)}
            required
            value={name}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Adresse *
          <input
            className="rounded-md border border-slate-300 px-3 py-2"
            maxLength={500}
            onChange={(event) => setAddress(event.target.value)}
            required
            value={address}
          />
        </label>
        <button
          className="rounded-md bg-green-800 px-5 py-2.5 font-semibold text-white sm:col-span-2"
          type="submit"
        >
          Créer la fiche
        </button>
      </form>

      {error && (
        <p
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-red-800"
          role="alert"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900"
          role="status"
        >
          {notice}
        </p>
      )}

      <section className="overflow-hidden rounded-xl border border-green-100 bg-white shadow-sm">
        <h2 className="border-b border-green-100 px-6 py-4 text-xl font-semibold text-green-950">
          Fiches
        </h2>
        {loading ? (
          <p className="px-6 py-8 text-slate-600">Chargement…</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((item) => (
              <article className="grid gap-3 px-6 py-4" key={item.id}>
                <div>
                  <h3 className="font-semibold text-green-950">{item.name}</h3>
                  <p className="text-sm text-slate-600">{item.address}</p>
                  <p className="mt-1 text-xs font-medium text-slate-500">
                    {item.status === 'APPROVED'
                      ? 'Approuvée'
                      : item.status === 'REJECTED'
                        ? 'Rejetée'
                        : 'En attente'}
                  </p>
                  {item.duplicateWarning && (
                    <p className="mt-1 text-sm font-medium text-amber-800">
                      Doublon ou similitude à examiner avant validation.
                    </p>
                  )}
                </div>
                {canManageScopedRoles(item.ownerAccountId) && (
                  <SheepfoldRolePanel sheepfold={item} />
                )}
                <section
                  aria-label={`Modifications de ${item.name}`}
                  className="space-y-3 rounded-lg bg-green-50 p-4"
                >
                  <h4 className="font-semibold">Modifications de la fiche</h4>
                  {(draftsBySheepfold[item.id] ?? []).length === 0 ? (
                    <p className="text-sm text-slate-600">
                      Aucune modification soumise.
                    </p>
                  ) : (
                    (draftsBySheepfold[item.id] ?? []).map((draft) => (
                      <article
                        className="space-y-2 rounded-md bg-white p-3"
                        key={draft.id}
                      >
                        <p className="text-sm font-medium">
                          {draft.name} — {draft.address}
                        </p>
                        <p className="text-xs text-slate-600">
                          {draft.status === 'PENDING'
                            ? 'Modification en attente'
                            : draft.status === 'APPROVED'
                              ? 'Modification approuvée'
                              : 'Modification rejetée'}
                          {draft.moderationReason
                            ? ` — ${draft.moderationReason}`
                            : ''}
                        </p>
                        {canModerate && draft.status === 'PENDING' && (
                          <div className="flex flex-wrap gap-2">
                            <button
                              className="rounded-md bg-green-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                              disabled={!moderationReason.trim()}
                              onClick={() =>
                                void moderateDraft(
                                  item.id,
                                  draft.id,
                                  'APPROVED',
                                )
                              }
                              type="button"
                            >
                              Approuver la modification
                            </button>
                            <button
                              className="rounded-md border border-red-300 px-3 py-2 text-sm font-semibold text-red-700 disabled:opacity-50"
                              disabled={!moderationReason.trim()}
                              onClick={() =>
                                void moderateDraft(
                                  item.id,
                                  draft.id,
                                  'REJECTED',
                                )
                              }
                              type="button"
                            >
                              Rejeter la modification
                            </button>
                          </div>
                        )}
                      </article>
                    ))
                  )}
                </section>
                {canModerate &&
                  (item.status === 'PENDING' ||
                    (draftsBySheepfold[item.id] ?? []).some(
                      (draft) => draft.status === 'PENDING',
                    )) && (
                    <label className="grid gap-1 text-sm font-medium sm:max-w-xl">
                      Motif de la décision *
                      <input
                        className="rounded-md border border-slate-300 px-3 py-2"
                        maxLength={500}
                        onChange={(event) =>
                          setModerationReason(event.target.value)
                        }
                        required
                        value={moderationReason}
                      />
                    </label>
                  )}
                {canModerate && item.status === 'PENDING' && (
                  <div className="grid gap-2 sm:max-w-xl">
                    <div className="flex gap-2">
                      <button
                        className="rounded-md bg-green-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                        disabled={!moderationReason.trim()}
                        onClick={() => void moderate(item.id, 'APPROVED')}
                        type="button"
                      >
                        Approuver
                      </button>
                      <button
                        className="rounded-md border border-red-300 px-3 py-2 text-sm font-semibold text-red-700 disabled:opacity-50"
                        disabled={!moderationReason.trim()}
                        onClick={() => void moderate(item.id, 'REJECTED')}
                        type="button"
                      >
                        Rejeter
                      </button>
                    </div>
                  </div>
                )}
              </article>
            ))}
            {items.length === 0 && (
              <p className="px-6 py-8 text-slate-600">
                Aucune bergerie enregistrée.
              </p>
            )}
          </div>
        )}
      </section>
    </main>
  );
}

export default function SheepfoldsPage() {
  return (
    <AuthGate requiredRoles={[]} requireAdministrator={false}>
      <SheepfoldRegistry />
    </AuthGate>
  );
}
