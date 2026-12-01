'use client';

import type { AccountRole } from '@ladoumtek/shared';
import { ReactNode, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from './session-provider';

const ADMIN_ROLES: AccountRole[] = [
  'ADMIN_TECHNICAL',
  'ADMIN_LEVEL_1',
  'ADMIN_LEVEL_2',
  'ADMIN_LEVEL_3',
];

export function AuthGate({
  children,
  requiredRoles = ADMIN_ROLES,
  requireAdministrator = true,
}: {
  children: ReactNode;
  requiredRoles?: AccountRole[];
  requireAdministrator?: boolean;
}) {
  const { session, loading, error } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (loading) {
      return;
    }
    if (
      !session?.account ||
      (requireAdministrator && session.type !== 'ADMINISTRATOR') ||
      (requiredRoles.length > 0 &&
        !session.account.roles.some((role) => requiredRoles.includes(role)))
    ) {
      router.replace('/login');
    }
  }, [loading, requireAdministrator, requiredRoles, router, session]);

  if (loading || !session?.account) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-12">
        <p role="status">{error ?? 'Vérification de la session…'}</p>
      </main>
    );
  }

  if (
    (requireAdministrator && session.type !== 'ADMINISTRATOR') ||
    (requiredRoles.length > 0 &&
      !session.account.roles.some((role) => requiredRoles.includes(role)))
  ) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-12">
        <p role="status">Redirection vers la connexion…</p>
      </main>
    );
  }
  return children;
}
