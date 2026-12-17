'use client';

import Link from 'next/link';
import { useSession } from './session-provider';

export function TechnicalAdminLink() {
  const { session } = useSession();
  if (
    session?.type !== 'ADMINISTRATOR' ||
    !session.account?.roles.includes('ADMIN_TECHNICAL')
  ) {
    return null;
  }
  return (
    <Link
      className="w-fit rounded-md border border-green-800 px-5 py-3 font-semibold text-green-900 hover:bg-green-50"
      href="/accounts"
    >
      Comptes et habilitations
    </Link>
  );
}
