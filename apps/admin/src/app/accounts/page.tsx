'use client';

import type {
  AccountProfile,
  AccountRole,
  AccountStatus,
} from '@ladoumtek/shared';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { AuthGate } from '../../components/auth-gate';
import { SessionActions } from '../../components/session-actions';
import { apiRequest } from '../../lib/api';

const ASSIGNABLE_ROLES: AccountRole[] = [
  'ADMIN_LEVEL_1',
  'ADMIN_LEVEL_2',
  'ADMIN_LEVEL_3',
];

function AccountsManager() {
  const [accounts, setAccounts] = useState<AccountProfile[]>([]);
  const [profiles, setProfiles] = useState<
    Array<{ code: string; name: string; active: boolean; protected: boolean }>
  >([]);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [selectedProfileCode, setSelectedProfileCode] = useState('');
  const [selectedScope, setSelectedScope] = useState('GLOBAL');
  const [scopeId, setScopeId] = useState('');
  const [profileReason, setProfileReason] = useState('');
  const [calculatedPermissions, setCalculatedPermissions] = useState<
    Array<{ code: string; scope: string }>
  >([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAccounts = useCallback(async () => {
    setError(null);
    try {
      setAccounts(await apiRequest<AccountProfile[]>('/admin/accounts'));
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Les comptes n’ont pas pu être chargés.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  useEffect(() => {
    void Promise.all([
      apiRequest<{
        profiles: Array<{
          code: string;
          name: string;
          active: boolean;
          protected: boolean;
        }>;
      }>('/admin/permissions'),
      apiRequest<Array<{ code: string; scope: string }>>(
        '/admin/permissions/me',
      ),
    ])
      .then(([matrix, permissions]) => {
        setProfiles(matrix.profiles);
        setCalculatedPermissions(permissions);
      })
      .catch(() => {
        setProfiles([]);
        setCalculatedPermissions([]);
      });
  }, []);

  async function updateStatus(account: AccountProfile) {
    const status: AccountStatus =
      account.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    setError(null);
    try {
      await apiRequest<AccountProfile>(`/admin/accounts/${account.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadAccounts();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Le statut du compte n’a pas pu être modifié.',
      );
    }
  }

  async function updateRole(account: AccountProfile, role: AccountRole) {
    const assigned = account.roles.includes(role);
    setError(null);
    try {
      await apiRequest(`/admin/accounts/${account.id}/roles`, {
        method: assigned ? 'DELETE' : 'POST',
        body: JSON.stringify({ role }),
      });
      await loadAccounts();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Le rôle n’a pas pu être modifié.',
      );
    }
  }

  async function assignPermissionProfile(account: AccountProfile) {
    setSelectedAccountId(account.id);
  }

  async function submitProfileAssignment() {
    if (!selectedAccountId || !selectedProfileCode || !profileReason.trim()) {
      setError('Profil, compte et motif sont requis.');
      return;
    }
    if (selectedScope !== 'GLOBAL' && !scopeId.trim()) {
      setError('Un périmètre est requis.');
      return;
    }
    if (!window.confirm('Confirmer l’attribution de ce profil ?')) return;
    setError(null);
    try {
      await apiRequest(
        `/admin/permissions/accounts/${selectedAccountId}/profiles`,
        {
          method: 'POST',
          body: JSON.stringify({
            profileCode: selectedProfileCode,
            scope: selectedScope,
            scopeId: selectedScope === 'GLOBAL' ? undefined : scopeId,
            reason: profileReason,
            confirmed: true,
          }),
        },
      );
      await loadAccounts();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Le profil n’a pas pu être attribué.',
      );
    }
  }

  async function submitProfileRevocation() {
    if (!selectedAccountId || !selectedProfileCode || !profileReason.trim()) {
      setError('Profil, compte et motif sont requis.');
      return;
    }
    if (!window.confirm('Confirmer la révocation de ce profil ?')) return;
    setError(null);
    try {
      await apiRequest(
        `/admin/permissions/accounts/${selectedAccountId}/profiles`,
        {
          method: 'DELETE',
          body: JSON.stringify({
            profileCode: selectedProfileCode,
            scope: selectedScope,
            scopeId: selectedScope === 'GLOBAL' ? undefined : scopeId,
            reason: profileReason,
            confirmed: true,
          }),
        },
      );
      await loadAccounts();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Le profil n’a pas pu être révoqué.',
      );
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-6xl space-y-8 px-6 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-green-800">
            Administration technique
          </p>
          <h1 className="mt-2 text-3xl font-bold text-green-950">
            Comptes et habilitations
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link className="font-medium text-green-800 underline" href="/">
            Accueil
          </Link>
          <SessionActions />
        </div>
      </header>

      {error && (
        <p className="rounded-md bg-red-50 px-4 py-3 text-red-800" role="alert">
          {error}
        </p>
      )}
      <section className="grid gap-4 rounded-xl border border-green-100 bg-white p-5 md:grid-cols-2">
        <label>
          Compte cible
          <select
            className="mt-2 block w-full rounded border p-2"
            value={selectedAccountId}
            onChange={(event) => setSelectedAccountId(event.target.value)}
          >
            <option value="">Sélectionner un compte</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.username}
              </option>
            ))}
          </select>
        </label>
        <label>
          Profil
          <select
            className="mt-2 block w-full rounded border p-2"
            value={selectedProfileCode}
            onChange={(event) => setSelectedProfileCode(event.target.value)}
          >
            <option value="">Sélectionner un profil</option>
            {profiles
              .filter((profile) => profile.active)
              .map((profile) => (
                <option key={profile.code} value={profile.code}>
                  {profile.name}
                  {profile.protected ? ' — protégé' : ''}
                </option>
              ))}
          </select>
        </label>
        <label>
          Périmètre
          <select
            className="mt-2 block w-full rounded border p-2"
            value={selectedScope}
            onChange={(event) => setSelectedScope(event.target.value)}
          >
            <option value="GLOBAL">Global</option>
            <option value="PERSONAL">Personnel</option>
            <option value="SHEEPFOLD">Bergerie</option>
            <option value="SUBSCRIPTION">Abonnement</option>
            <option value="VETERINARY">Vétérinaire</option>
          </select>
        </label>
        {selectedScope !== 'GLOBAL' && (
          <label>
            Identifiant du périmètre
            <input
              className="mt-2 block w-full rounded border p-2"
              value={scopeId}
              onChange={(event) => setScopeId(event.target.value)}
              type="text"
            />
          </label>
        )}
        <label className="md:col-span-2">
          Motif obligatoire
          <input
            className="mt-2 block w-full rounded border p-2"
            value={profileReason}
            onChange={(event) => setProfileReason(event.target.value)}
            type="text"
          />
        </label>
        <div className="flex gap-3 md:col-span-2">
          <button
            className="rounded bg-green-800 px-4 py-2 font-semibold text-white"
            onClick={() => void submitProfileAssignment()}
            type="button"
          >
            Attribuer
          </button>
          <button
            className="rounded border border-red-700 px-4 py-2 font-semibold text-red-700"
            onClick={() => void submitProfileRevocation()}
            type="button"
          >
            Révoquer
          </button>
        </div>
        {calculatedPermissions.length > 0 && (
          <p className="md:col-span-2 text-sm text-slate-600">
            Permissions calculées :{' '}
            {calculatedPermissions
              .map((permission) => permission.code)
              .join(', ')}
          </p>
        )}
      </section>
      <section className="overflow-hidden rounded-xl border border-green-100 bg-white shadow-sm">
        {loading ? (
          <p className="px-6 py-8" role="status">
            Chargement des comptes…
          </p>
        ) : accounts.length === 0 ? (
          <p className="px-6 py-8">Aucun compte.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-green-50 text-green-950">
                <tr>
                  <th className="px-5 py-3">Utilisateur</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Statut</th>
                  <th className="px-5 py-3">Rôles</th>
                  <th className="px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accounts.map((account) => (
                  <tr key={account.id}>
                    <td className="px-5 py-4">
                      <strong>{account.username}</strong>
                      <br />
                      {account.name} {account.firstNames}
                    </td>
                    <td className="px-5 py-4">{account.email}</td>
                    <td className="px-5 py-4">{account.status}</td>
                    <td className="px-5 py-4">
                      <div className="grid gap-1">
                        {account.roles.map((role) => (
                          <span key={role}>{role}</span>
                        ))}
                        {ASSIGNABLE_ROLES.map((role) => (
                          <label className="flex items-center gap-2" key={role}>
                            <input
                              checked={account.roles.includes(role)}
                              onChange={() => void updateRole(account, role)}
                              type="checkbox"
                            />
                            {role.replaceAll('_', ' ')}
                          </label>
                        ))}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="grid gap-2">
                        <button
                          className="font-semibold text-green-800 underline"
                          onClick={() => void updateStatus(account)}
                          type="button"
                        >
                          {account.status === 'SUSPENDED'
                            ? 'Réactiver'
                            : 'Suspendre'}
                        </button>
                        <button
                          className="font-semibold text-green-800 underline"
                          onClick={() => void assignPermissionProfile(account)}
                          type="button"
                        >
                          Attribuer un profil
                        </button>
                      </div>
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

export default function AccountsPage() {
  return (
    <AuthGate requiredRoles={['ADMIN_TECHNICAL']}>
      <AccountsManager />
    </AuthGate>
  );
}
