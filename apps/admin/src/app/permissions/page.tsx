'use client';

import Link from 'next/link';
import { Fragment, useCallback, useEffect, useState } from 'react';
import { AuthGate } from '../../components/auth-gate';
import { SessionActions } from '../../components/session-actions';
import { apiRequest } from '../../lib/api';

type PermissionProfile = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  active: boolean;
  protected: boolean;
  grants: Array<{ permission: { code: string } }>;
};

type PermissionModule = {
  code: string;
  name: string;
  permissions: Array<{
    code: string;
    name: string;
    description: string | null;
    scope: string;
  }>;
};

type Matrix = { modules: PermissionModule[]; profiles: PermissionProfile[] };
type Audit = {
  id: string;
  profileCode: string;
  permissionCode: string;
  previousValue: boolean;
  newValue: boolean;
  reason: string;
  createdAt: string;
  actor: { username: string };
};

function PermissionsManager() {
  const [matrix, setMatrix] = useState<Matrix | null>(null);
  const [history, setHistory] = useState<Audit[]>([]);
  const [profileFilter, setProfileFilter] = useState('');
  const [moduleFilter, setModuleFilter] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [nextMatrix, nextHistory] = await Promise.all([
        apiRequest<Matrix>('/admin/permissions'),
        apiRequest<Audit[]>('/admin/permissions/history'),
      ]);
      setMatrix(nextMatrix);
      setHistory(nextHistory);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Chargement impossible.',
      );
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function updatePermission(
    profileCode: string,
    permissionCode: string,
    granted: boolean,
  ) {
    const reason = window.prompt('Motif de la modification');
    if (!reason?.trim()) return;
    if (!window.confirm('Confirmer cette modification sensible ?')) return;
    setError(null);
    try {
      await apiRequest('/admin/permissions', {
        method: 'PATCH',
        body: JSON.stringify({
          profileCode,
          permissionCode,
          granted: !granted,
          reason,
          confirmed: true,
        }),
      });
      await load();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Modification refusée.',
      );
    }
  }

  const profiles = matrix?.profiles.filter(
    (profile) => !profileFilter || profile.code === profileFilter,
  );
  const modules = matrix?.modules.filter(
    (module) => !moduleFilter || module.code === moduleFilter,
  );

  return (
    <main className="mx-auto min-h-screen max-w-7xl space-y-8 px-6 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-green-800">
            Habilitations dynamiques
          </p>
          <h1 className="mt-2 text-3xl font-bold text-green-950">
            Profils et permissions
          </h1>
        </div>
        <div className="flex gap-4">
          <Link
            className="font-medium text-green-800 underline"
            href="/accounts"
          >
            Comptes
          </Link>
          <SessionActions />
        </div>
      </header>
      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-red-800">
          {error}
        </p>
      )}
      <section className="grid gap-4 rounded-xl border border-green-100 bg-white p-5 md:grid-cols-2">
        <label>
          Profil
          <select
            className="mt-2 block w-full rounded border p-2"
            value={profileFilter}
            onChange={(event) => setProfileFilter(event.target.value)}
          >
            <option value="">Tous les profils</option>
            {matrix?.profiles.map((profile) => (
              <option key={profile.code} value={profile.code}>
                {profile.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Module
          <select
            className="mt-2 block w-full rounded border p-2"
            value={moduleFilter}
            onChange={(event) => setModuleFilter(event.target.value)}
          >
            <option value="">Tous les modules</option>
            {matrix?.modules.map((module) => (
              <option key={module.code} value={module.code}>
                {module.name}
              </option>
            ))}
          </select>
        </label>
      </section>
      {profiles && modules && (
        <section className="overflow-x-auto rounded-xl border border-green-100 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-green-50">
              <tr>
                <th className="px-4 py-3">Profil / permission</th>
                {profiles.map((profile) => (
                  <th className="px-4 py-3" key={profile.id}>
                    {profile.name}
                    {profile.protected && (
                      <span className="ml-2 text-xs">Protégé</span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {modules.map((module) => (
                <Fragment key={module.code}>
                  <tr>
                    <td
                      colSpan={profiles.length + 1}
                      className="bg-slate-50 px-4 py-2 font-bold"
                    >
                      {module.name}
                    </td>
                  </tr>
                  {module.permissions.map((permission) => (
                    <tr key={permission.code}>
                      <td className="px-4 py-3">
                        <strong>{permission.name}</strong>
                        <div className="text-xs text-slate-500">
                          {permission.code} · Périmètre {permission.scope}
                        </div>
                      </td>
                      {profiles.map((profile) => {
                        const granted = profile.grants.some(
                          (grant) => grant.permission.code === permission.code,
                        );
                        return (
                          <td className="px-4 py-3" key={profile.id}>
                            <input
                              aria-label={`${profile.name}: ${permission.name}`}
                              checked={granted}
                              onChange={() =>
                                void updatePermission(
                                  profile.code,
                                  permission.code,
                                  granted,
                                )
                              }
                              type="checkbox"
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </section>
      )}
      <section className="space-y-3">
        <h2 className="text-xl font-bold text-green-950">Historique</h2>
        {history.map((entry) => (
          <article className="rounded border px-4 py-3 text-sm" key={entry.id}>
            <strong>{entry.profileCode}</strong>: {entry.permissionCode} —{' '}
            {String(entry.previousValue)} → {String(entry.newValue)}
            <div>
              {entry.reason} · {entry.actor.username} ·{' '}
              {new Date(entry.createdAt).toLocaleString('fr-FR')}
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}

export default function PermissionsPage() {
  return (
    <AuthGate requiredRoles={['ADMIN_TECHNICAL', 'ADMIN_LEVEL_3']}>
      <PermissionsManager />
    </AuthGate>
  );
}
