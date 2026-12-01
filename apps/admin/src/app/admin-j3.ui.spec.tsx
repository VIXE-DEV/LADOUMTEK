/** @jest-environment jsdom */

import type {
  AccountRole,
  AnimalPhotoRecord,
  AnimalRecord,
  AnimalTransferRecord,
  SheepfoldAccountCandidate,
  SheepfoldDraftRecord,
  SheepfoldRecord,
  SheepfoldRoleRecord,
} from '@ladoumtek/shared';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import AnimalsPage from './animals/page';
import SheepfoldsPage from './sheepfolds/page';
import { useSession } from '../components/session-provider';
import { apiRequest } from '../lib/api';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace: jest.fn() }),
}));
jest.mock('../components/session-provider', () => ({
  useSession: jest.fn(),
}));
jest.mock('../lib/api', () => ({
  apiRequest: jest.fn(),
}));

const mockedApiRequest = jest.mocked(apiRequest);
const mockedUseSession = jest.mocked(useSession);

const animal: AnimalRecord = {
  id: 'animal-1',
  earTag: 'J3-ANIMAL-1',
  name: 'Aïcha',
  sex: 'FEMALE',
  birthDate: '2021-01-01',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  sheepfoldId: 'farm-source',
  fatherId: 'parent-1',
  motherId: null,
  pedigree: [
    {
      id: 'parent-1',
      earTag: 'J3-PARENT-1',
      name: 'Parent',
      sex: 'MALE',
      birthDate: '2018-01-01',
      generation: 1,
      relationship: 'FATHER',
      childId: 'animal-1',
    },
    {
      id: 'grandparent-1',
      earTag: 'J3-GRANDPARENT-1',
      name: null,
      sex: 'MALE',
      birthDate: '2015-01-01',
      generation: 2,
      relationship: 'FATHER',
      childId: 'parent-1',
    },
    {
      id: 'ancestor-1',
      earTag: 'J3-ANCESTOR-1',
      name: null,
      sex: 'MALE',
      birthDate: '2012-01-01',
      generation: 3,
      relationship: 'FATHER',
      childId: 'grandparent-1',
    },
  ],
  permissions: {
    canEdit: true,
    canTransfer: false,
    canViewReplacedPhotos: false,
  },
};

const sourceSheepfold: SheepfoldRecord = {
  id: 'farm-source',
  name: 'Bergerie source',
  address: 'Adresse source',
  ownerAccountId: 'owner-1',
  status: 'APPROVED',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};
const destinationSheepfold: SheepfoldRecord = {
  ...sourceSheepfold,
  id: 'farm-destination',
  name: 'Bergerie destination',
  ownerAccountId: 'owner-2',
};

function photo(
  id: string,
  status: AnimalPhotoRecord['status'] = 'ACTIVE',
): AnimalPhotoRecord {
  return {
    id,
    animalId: animal.id,
    earTag: animal.earTag,
    status,
    caption: `Photo ${id}`,
    isPrimary: id === 'photo-1',
    importerAccountId: 'owner-1',
    mimeType: 'image/webp',
    storagePath: `animal-photos/${id}.webp`,
    url: `/api/animals/${animal.id}/photos/${id}/file`,
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}

function setSession(roles: AccountRole[]) {
  const isAdministrator = roles.some((role) =>
    ['ADMIN_LEVEL_1', 'ADMIN_LEVEL_2', 'ADMIN_LEVEL_3'].includes(role),
  );
  mockedUseSession.mockReturnValue({
    session: {
      type: isAdministrator ? 'ADMINISTRATOR' : 'SUBSCRIBER',
      client: 'WEB',
      expiresAt: '2027-01-01T00:00:00.000Z',
      account: {
        id: 'admin-1',
        username: 'admin',
        name: 'Admin',
        firstNames: 'J3',
        email: 'admin@example.test',
        status: 'ACTIVE',
        breederStatus: 'AMATEUR',
        roles,
      },
    },
    loading: false,
    error: null,
    refresh: async () => null,
    logout: async () => undefined,
  });
}

function configureAnimalApi(
  options: {
    photos?: AnimalPhotoRecord[];
    transfers?: AnimalTransferRecord[];
    writeFailure?: boolean;
    onTransfer?: () => void;
  } = {},
) {
  const photos = options.photos ?? [photo('photo-1')];
  const transfers = options.transfers ?? [];
  mockedApiRequest.mockImplementation(async (path, init) => {
    if (path === '/animals') return [animal] as never;
    if (path === '/sheepfolds') {
      return [sourceSheepfold, destinationSheepfold] as never;
    }
    if (path.endsWith('/photos') && init?.method !== 'POST') {
      return photos as never;
    }
    if (path.endsWith('/transfers') && init?.method !== 'POST') {
      return transfers as never;
    }
    if (path.endsWith('/photos') && init?.method === 'POST') {
      if (options.writeFailure) throw new Error('Permission denied by API');
      return photo('photo-new') as never;
    }
    if (path.endsWith('/transfers') && init?.method === 'POST') {
      options.onTransfer?.();
      return animal as never;
    }
    return undefined as never;
  });
}

function configureSheepfoldApi(
  drafts: SheepfoldDraftRecord[],
  onModerate?: (draftId: string, status: 'APPROVED' | 'REJECTED') => void,
  ownerAccountId = 'admin-1',
) {
  const sheepfold: SheepfoldRecord = {
    ...sourceSheepfold,
    ownerAccountId,
  };
  let currentDrafts = [...drafts];
  let currentRoles: SheepfoldRoleRecord[] = [];
  mockedApiRequest.mockImplementation(async (path, init) => {
    if (path === '/sheepfolds') return [sheepfold] as never;
    if (path === `/sheepfolds/${sheepfold.id}/roles` && !init?.method) {
      return currentRoles as never;
    }
    if (
      path === `/sheepfolds/${sheepfold.id}/role-candidates?search=Amin` &&
      !init?.method
    ) {
      return [
        {
          id: 'target-account',
          username: 'amin',
          name: 'Aminata',
          firstNames: 'Diallo',
        } satisfies SheepfoldAccountCandidate,
      ] as never;
    }
    if (
      path === `/sheepfolds/${sheepfold.id}/roles` &&
      init?.method === 'POST'
    ) {
      const body = JSON.parse(String(init.body)) as {
        accountId: string;
        role: SheepfoldRoleRecord['role'];
      };
      currentRoles = [
        ...currentRoles,
        {
          id: 'role-grant',
          accountId: body.accountId,
          username: 'amin',
          name: 'Aminata',
          firstNames: 'Diallo',
          role: body.role,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ];
      return currentRoles.at(-1) as never;
    }
    if (
      path === `/sheepfolds/${sheepfold.id}/roles` &&
      init?.method === 'DELETE'
    ) {
      currentRoles = [];
      return { removed: true } as never;
    }
    if (path === `/sheepfolds/${sheepfold.id}/drafts`) {
      return currentDrafts as never;
    }
    if (path.includes('/drafts/') && init?.method === 'PATCH') {
      const body = JSON.parse(String(init.body)) as {
        status: 'APPROVED' | 'REJECTED';
      };
      const draftId = path.split('/')[4];
      onModerate?.(draftId, body.status);
      currentDrafts = currentDrafts.map((entry) =>
        entry.id === draftId
          ? {
              ...entry,
              status: body.status,
              moderationReason: 'Vérifié',
            }
          : entry,
      );
      return currentDrafts.find((entry) => entry.id === draftId) as never;
    }
    return undefined as never;
  });
}

function draft(
  id: string,
  status: SheepfoldDraftRecord['status'],
): SheepfoldDraftRecord {
  return {
    id,
    sheepfoldId: sourceSheepfold.id,
    authorAccountId: 'owner-1',
    name: `Nom ${id}`,
    address: `Adresse ${id}`,
    status,
    moderatorAccountId: null,
    moderatedAt: null,
    moderationReason: null,
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}

describe('admin J3 interface journeys', () => {
  beforeEach(() => {
    mockedApiRequest.mockReset();
  });

  it('shows the four-generation pedigree and album count without write controls for a read-only role', async () => {
    setSession(['VETERINARIAN']);
    const readOnlyAnimal = {
      ...animal,
      permissions: {
        canEdit: false,
        canTransfer: false,
        canViewReplacedPhotos: false,
      },
    };
    mockedApiRequest.mockImplementation(async (path) => {
      if (path === '/animals') return [readOnlyAnimal] as never;
      if (path === '/sheepfolds') return [sourceSheepfold] as never;
      if (path.endsWith('/photos')) return [photo('photo-1')] as never;
      if (path.endsWith('/transfers')) return [] as never;
      return undefined as never;
    });

    render(<AnimalsPage />);
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Généalogie, album et transferts',
      }),
    );

    expect(await screen.findByText('Pedigree — 4 générations')).toBeTruthy();
    expect(screen.getByText('Génération 4')).toBeTruthy();
    expect(screen.getByText('1/12 photos actives')).toBeTruthy();
    expect(screen.getByText('Accès en lecture seule à l’album.')).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Enregistrer la photo' }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Enregistrer le transfert' }),
    ).toBeNull();
  });

  it('requires replacing an active photo at the 12-photo limit and uploads multipart data', async () => {
    setSession(['SHEEPFOLD_MANAGER']);
    const photos = Array.from({ length: 12 }, (_, index) =>
      photo(`photo-${index + 1}`),
    );
    configureAnimalApi({ photos });
    render(<AnimalsPage />);
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Généalogie, album et transferts',
      }),
    );

    expect(await screen.findByText('12/12 photos actives')).toBeTruthy();
    const file = new File(['image'], 'photo.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Ajouter ou remplacer une photo'), {
      target: { files: [file] },
    });
    fireEvent.change(screen.getByLabelText('Photo à remplacer *'), {
      target: { value: 'photo-2' },
    });
    const uploadForm = screen
      .getByRole('button', { name: 'Enregistrer la photo' })
      .closest('form');
    expect(uploadForm).not.toBeNull();
    fireEvent.submit(uploadForm!);

    expect(await screen.findByText('Photo enregistrée.')).toBeTruthy();
    await waitFor(() => {
      const upload = mockedApiRequest.mock.calls.find(
        ([path, init]) =>
          path === `/animals/${animal.id}/photos` && init?.method === 'POST',
      );
      expect(upload).toBeTruthy();
      expect(upload?.[1]?.body).toBeInstanceOf(FormData);
      expect((upload?.[1]?.body as FormData).get('replacePhotoId')).toBe(
        'photo-2',
      );
    });
  });

  it('shows API denials instead of treating a failed photo write as successful', async () => {
    setSession(['SHEEPFOLD_MANAGER']);
    configureAnimalApi({ writeFailure: true });
    render(<AnimalsPage />);
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Généalogie, album et transferts',
      }),
    );
    await screen.findByText('1/12 photos actives');
    fireEvent.change(screen.getByLabelText('Ajouter ou remplacer une photo'), {
      target: {
        files: [new File(['image'], 'photo.png', { type: 'image/png' })],
      },
    });
    const uploadForm = screen
      .getByRole('button', { name: 'Enregistrer la photo' })
      .closest('form');
    expect(uploadForm).not.toBeNull();
    fireEvent.submit(uploadForm!);
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Permission denied by API',
    );
  });

  it('lets a permitted owner initiate a transfer and refreshes the transfer history', async () => {
    setSession(['SHEEPFOLD_ADMIN']);
    let transferCount = 0;
    const firstTransfer: AnimalTransferRecord = {
      id: 'transfer-1',
      fromSheepfoldId: sourceSheepfold.id,
      fromSheepfoldName: sourceSheepfold.name,
      toSheepfoldId: destinationSheepfold.id,
      toSheepfoldName: destinationSheepfold.name,
      performedByAccountId: 'owner-1',
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    const permittedAnimal = {
      ...animal,
      permissions: { ...animal.permissions!, canTransfer: true },
    };
    mockedApiRequest.mockImplementation(async (path, init) => {
      if (path === '/animals') return [permittedAnimal] as never;
      if (path === '/sheepfolds') {
        return [sourceSheepfold, destinationSheepfold] as never;
      }
      if (path.endsWith('/photos')) return [] as never;
      if (path.endsWith('/transfers') && init?.method === 'POST') {
        transferCount += 1;
        return permittedAnimal as never;
      }
      if (path.endsWith('/transfers')) {
        return (transferCount ? [firstTransfer] : []) as never;
      }
      return undefined as never;
    });

    render(<AnimalsPage />);
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Généalogie, album et transferts',
      }),
    );
    fireEvent.change(
      await screen.findByLabelText('Transférer vers une bergerie approuvée'),
      { target: { value: destinationSheepfold.id } },
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Enregistrer le transfert' }),
    );

    expect(
      await screen.findByText(/Bergerie source → Bergerie destination/),
    ).toBeTruthy();
    expect(mockedApiRequest).toHaveBeenCalledWith(
      `/animals/${animal.id}/transfers`,
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('lists draft states and lets level 2 approve a pending change', async () => {
    setSession(['ADMIN_LEVEL_2']);
    const drafts = [
      draft('draft-pending', 'PENDING'),
      draft('draft-pending-reject', 'PENDING'),
      draft('draft-approved', 'APPROVED'),
      draft('draft-rejected', 'REJECTED'),
    ];
    configureSheepfoldApi(drafts);

    render(<SheepfoldsPage />);
    expect(await screen.findAllByText('Modification en attente')).toHaveLength(
      2,
    );
    expect(screen.getByText('Modification approuvée')).toBeTruthy();
    expect(screen.getByText('Modification rejetée')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Motif de la décision *'), {
      target: { value: 'Vérifié' },
    });
    fireEvent.click(
      screen.getAllByRole('button', {
        name: 'Approuver la modification',
      })[0],
    );

    await waitFor(() => {
      expect(
        within(
          screen.getByText(/Nom draft-pending\s+—/).closest('article')!,
        ).getByText(/Modification approuvée/),
      ).toBeTruthy();
    });
    expect(mockedApiRequest).toHaveBeenCalledWith(
      `/sheepfolds/${sourceSheepfold.id}/drafts/draft-pending/moderation`,
      expect.objectContaining({ method: 'PATCH' }),
    );

    fireEvent.change(screen.getByLabelText('Motif de la décision *'), {
      target: { value: 'Vérifié après contrôle' },
    });
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Rejeter la modification' }),
      ).toHaveProperty('disabled', false);
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Rejeter la modification' }),
    );
    await waitFor(() => {
      expect(
        within(
          screen.getByText(/Nom draft-pending-reject\s+—/).closest('article')!,
        ).getByText(/Modification rejetée/),
      ).toBeTruthy();
    });
    expect(mockedApiRequest).toHaveBeenCalledWith(
      `/sheepfolds/${sourceSheepfold.id}/drafts/draft-pending-reject/moderation`,
      expect.objectContaining({ method: 'PATCH' }),
    );
  });

  it('does not expose moderation controls to level 1 and reports API rejection', async () => {
    setSession(['ADMIN_LEVEL_1']);
    configureSheepfoldApi([draft('draft-pending', 'PENDING')]);
    const { unmount } = render(<SheepfoldsPage />);

    expect(await screen.findByText('Modification en attente')).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Approuver la modification' }),
    ).toBeNull();
    unmount();

    setSession(['ADMIN_LEVEL_2']);
    mockedApiRequest.mockImplementation(async (path, init) => {
      if (path === '/sheepfolds') return [sourceSheepfold] as never;
      if (path === `/sheepfolds/${sourceSheepfold.id}/roles`) {
        return [] as never;
      }
      if (path === `/sheepfolds/${sourceSheepfold.id}/drafts`) {
        return [draft('draft-pending', 'PENDING')] as never;
      }
      if (path.includes('/drafts/') && init?.method === 'PATCH') {
        throw new Error('Decision refused by API');
      }
      return undefined as never;
    });
    render(<SheepfoldsPage />);
    fireEvent.change(await screen.findByLabelText('Motif de la décision *'), {
      target: { value: 'Vérifié' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Rejeter la modification' }),
    );

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Decision refused by API',
    );
  });

  it('lets the principal owner assign and revoke scoped sheepfold roles', async () => {
    setSession(['SHEEPFOLD_ADMIN']);
    configureSheepfoldApi([], undefined, 'admin-1');
    render(<SheepfoldsPage />);

    expect(await screen.findByText('Rôles de bergerie')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Rechercher un compte actif'), {
      target: { value: 'Amin' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Rechercher' }));
    fireEvent.change(await screen.findByLabelText('Compte'), {
      target: { value: 'target-account' },
    });
    fireEvent.change(screen.getByLabelText('Rôle'), {
      target: { value: 'SHEEPFOLD_MANAGER' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Attribuer le rôle' }));

    expect(
      await screen.findByText(/Aminata Diallo \(@amin\) — Gestionnaire/),
    ).toBeTruthy();
    expect(mockedApiRequest).toHaveBeenCalledWith(
      `/sheepfolds/${sourceSheepfold.id}/roles`,
      expect.objectContaining({ method: 'POST' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Retirer gestionnaire' }),
    );
    await waitFor(() => {
      expect(
        screen.queryByText(/Aminata Diallo \(@amin\) — Gestionnaire/),
      ).toBeNull();
    });
    expect(mockedApiRequest).toHaveBeenCalledWith(
      `/sheepfolds/${sourceSheepfold.id}/roles`,
      expect.objectContaining({ method: 'DELETE' }),
    );
  });

  it('does not expose scoped role controls to a non-owner manager', async () => {
    setSession(['SHEEPFOLD_MANAGER']);
    configureSheepfoldApi([], undefined, 'another-owner');
    render(<SheepfoldsPage />);

    await screen.findByText('Bergerie source');
    expect(screen.queryByText('Rôles de bergerie')).toBeNull();
    expect(
      mockedApiRequest.mock.calls.some(([path]) => path.endsWith('/roles')),
    ).toBe(false);
  });
});
