'use client';

import type {
  SheepfoldAccountCandidate,
  SheepfoldRecord,
  SheepfoldRole,
  SheepfoldRoleRecord,
} from '@ladoumtek/shared';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';

const roleLabels: Record<SheepfoldRole, string> = {
  SHEEPFOLD_ADMIN: 'Copropriétaire',
  SHEEPFOLD_MANAGER: 'Gestionnaire',
  VETERINARIAN: 'Vétérinaire',
};
const sheepfoldRoles: SheepfoldRole[] = [
  'SHEEPFOLD_ADMIN',
  'SHEEPFOLD_MANAGER',
  'VETERINARIAN',
];

export function SheepfoldRolePanel({
  sheepfold,
}: {
  sheepfold: SheepfoldRecord;
}) {
  const [roles, setRoles] = useState<SheepfoldRoleRecord[]>([]);
  const [candidates, setCandidates] = useState<SheepfoldAccountCandidate[]>([]);
  const [search, setSearch] = useState('');
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [selectedRole, setSelectedRole] =
    useState<SheepfoldRole>('SHEEPFOLD_MANAGER');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ownerRole = roles.find(
    (role) =>
      role.accountId === sheepfold.ownerAccountId &&
      role.role === 'SHEEPFOLD_ADMIN',
  );
  const loadRoles = useCallback(async () => {
    const result = await apiRequest<SheepfoldRoleRecord[]>(
      `/sheepfolds/${sheepfold.id}/roles`,
    );
    setRoles(result);
  }, [sheepfold.id]);

  useEffect(() => {
    let active = true;
    apiRequest<SheepfoldRoleRecord[]>(`/sheepfolds/${sheepfold.id}/roles`)
      .then((result) => {
        if (active) setRoles(result);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'Chargement des rôles impossible.',
          );
        }
      });
    return () => {
      active = false;
    };
  }, [sheepfold.id]);

  async function searchAccounts(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setCandidates([]);
    setSelectedAccountId('');
    try {
      const result = await apiRequest<SheepfoldAccountCandidate[]>(
        `/sheepfolds/${sheepfold.id}/role-candidates?search=${encodeURIComponent(search)}`,
      );
      setCandidates(result);
    } catch (searchError) {
      setError(
        searchError instanceof Error
          ? searchError.message
          : 'Recherche de compte impossible.',
      );
    }
  }

  async function assignRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedAccountId) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/sheepfolds/${sheepfold.id}/roles`, {
        method: 'POST',
        body: JSON.stringify({
          accountId: selectedAccountId,
          role: selectedRole,
        }),
      });
      setSelectedAccountId('');
      setCandidates([]);
      setSearch('');
      await loadRoles();
    } catch (assignError) {
      setError(
        assignError instanceof Error
          ? assignError.message
          : 'Attribution du rôle impossible.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function revokeRole(role: SheepfoldRoleRecord) {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/sheepfolds/${sheepfold.id}/roles`, {
        method: 'DELETE',
        body: JSON.stringify({
          accountId: role.accountId,
          role: role.role,
        }),
      });
      await loadRoles();
    } catch (revokeError) {
      setError(
        revokeError instanceof Error
          ? revokeError.message
          : 'Révocation du rôle impossible.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label={`Rôles scoped de ${sheepfold.name}`}
      className="space-y-3 rounded-lg border border-slate-200 bg-white p-4"
    >
      <h4 className="font-semibold">Rôles de bergerie</h4>
      {error && (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
      <ul className="space-y-2">
        <li className="text-sm">
          Propriétaire principal —{' '}
          {ownerRole
            ? `${ownerRole.name} ${ownerRole.firstNames} (@${ownerRole.username})`
            : sheepfold.ownerAccountId}
        </li>
        {roles
          .filter((role) => role.id !== ownerRole?.id)
          .map((role) => (
            <li
              className="flex flex-wrap items-center justify-between gap-2 text-sm"
              key={role.id}
            >
              <span>
                {role.name} {role.firstNames} (@{role.username}) —{' '}
                {roleLabels[role.role]}
              </span>
              {role.accountId !== sheepfold.ownerAccountId ||
              role.role !== 'SHEEPFOLD_ADMIN' ? (
                <button
                  className="rounded border border-red-300 px-2 py-1 text-red-700 disabled:opacity-50"
                  disabled={busy}
                  onClick={() => void revokeRole(role)}
                  type="button"
                >
                  Retirer {roleLabels[role.role].toLowerCase()}
                </button>
              ) : null}
            </li>
          ))}
      </ul>
      <form className="grid gap-2 sm:grid-cols-2" onSubmit={searchAccounts}>
        <label className="grid gap-1 text-sm font-medium">
          Rechercher un compte actif
          <input
            className="rounded border border-slate-300 px-3 py-2"
            minLength={2}
            onChange={(event) => setSearch(event.target.value)}
            required
            value={search}
          />
        </label>
        <button
          className="self-end rounded border border-green-800 px-3 py-2 font-semibold text-green-900"
          type="submit"
        >
          Rechercher
        </button>
      </form>
      {candidates.length > 0 && (
        <form className="grid gap-2 sm:grid-cols-2" onSubmit={assignRole}>
          <label className="grid gap-1 text-sm font-medium">
            Compte
            <select
              onChange={(event) => setSelectedAccountId(event.target.value)}
              required
              value={selectedAccountId}
            >
              <option value="">Choisir un compte</option>
              {candidates.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.name} {candidate.firstNames} (@
                  {candidate.username})
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Rôle
            <select
              onChange={(event) => {
                const nextRole = sheepfoldRoles.find(
                  (role) => role === event.target.value,
                );
                if (nextRole) setSelectedRole(nextRole);
              }}
              value={selectedRole}
            >
              <option value="SHEEPFOLD_ADMIN">Copropriétaire</option>
              <option value="SHEEPFOLD_MANAGER">Gestionnaire</option>
              <option value="VETERINARIAN">Vétérinaire</option>
            </select>
          </label>
          <button
            className="rounded bg-green-800 px-3 py-2 font-semibold text-white disabled:opacity-50 sm:col-span-2"
            disabled={busy || !selectedAccountId}
            type="submit"
          >
            Attribuer le rôle
          </button>
        </form>
      )}
    </section>
  );
}
