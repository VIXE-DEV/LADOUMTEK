import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  AccountRole,
  SheepfoldDraftStatus,
  SheepfoldStatus,
} from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SheepfoldsService } from './sheepfolds.service';

const OWNER_ID = 'owner-account';
const ADMIN_ID = 'admin-account';
const SHEEPFOLD_ID = 'sheepfold-id';
const DRAFT_ID = 'draft-id';

const pendingSheepfold = {
  id: SHEEPFOLD_ID,
  name: 'Bergerie A',
  address: 'Dakar',
  ownerAccountId: OWNER_ID,
  status: SheepfoldStatus.PENDING,
};

const pendingDraft = {
  id: DRAFT_ID,
  sheepfoldId: SHEEPFOLD_ID,
  authorAccountId: OWNER_ID,
  name: 'Bergerie A modifiée',
  address: 'Thiès',
  status: SheepfoldDraftStatus.PENDING,
};

describe('SheepfoldsService J3 workflow', () => {
  const tx = {
    sheepfold: {
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
    sheepfoldDraft: {
      create: jest.fn(),
      updateMany: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
    sheepfoldAudit: { create: jest.fn() },
    accountRoleGrant: { create: jest.fn(), deleteMany: jest.fn() },
    permissionProfile: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ id: 'profile-sheepfold-admin' }),
    },
    accountPermissionProfile: {
      create: jest.fn(),
      update: jest.fn(),
    },
  };
  const prisma = {
    sheepfold: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    sheepfoldDraft: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
    sheepfoldAudit: { create: jest.fn() },
    account: { findUnique: jest.fn(), findMany: jest.fn() },
    accountRoleGrant: { findMany: jest.fn(), create: jest.fn() },
    accountPermissionProfile: {
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
    },
    permissionProfile: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ id: 'profile-sheepfold-admin' }),
    },
    $transaction: jest.fn((callback: (client: typeof tx) => unknown) =>
      callback(tx),
    ),
  } as unknown as PrismaService;
  const permissions = {
    hasPermission: jest.fn(
      async (accountId: string, permissionCode: string, scopeId?: string) => {
        const grants = (await prisma.accountRoleGrant.findMany({
          where: { accountId },
        })) as Array<{ role: AccountRole; scopeId: string | null }>;
        const global = grants.some(
          (grant) =>
            grant.scopeId === null &&
            [
              AccountRole.ADMIN_LEVEL_1,
              AccountRole.ADMIN_LEVEL_2,
              AccountRole.ADMIN_LEVEL_3,
            ].some((role) => role === grant.role),
        );
        if (global) return true;
        if (
          accountId === OWNER_ID &&
          [
            'SHEEPFOLD_VIEW',
            'SHEEPFOLD_UPDATE',
            'SHEEPFOLD_MEMBER_MANAGE',
          ].includes(permissionCode)
        ) {
          return true;
        }
        if (
          ['SHEEPFOLD_MODERATE', 'sheepfolds.manage'].includes(permissionCode)
        ) {
          return global;
        }
        if (permissionCode === 'SHEEPFOLD_UPDATE') {
          return grants.some(
            (grant) =>
              grant.scopeId !== null &&
              (!scopeId || grant.scopeId === scopeId) &&
              grant.role === AccountRole.SHEEPFOLD_ADMIN,
          );
        }
        if (permissionCode === 'SHEEPFOLD_MEMBER_MANAGE') {
          return grants.some(
            (grant) =>
              grant.scopeId !== null &&
              (!scopeId || grant.scopeId === scopeId) &&
              grant.role === AccountRole.SHEEPFOLD_ADMIN,
          );
        }
        if (permissionCode === 'SHEEPFOLD_VIEW') {
          return grants.some(
            (grant) =>
              grant.scopeId !== null &&
              (!scopeId || grant.scopeId === scopeId) &&
              [
                AccountRole.SHEEPFOLD_ADMIN,
                AccountRole.SHEEPFOLD_MANAGER,
                AccountRole.VETERINARIAN,
              ].some((role) => role === grant.role),
          );
        }
        if (
          permissionCode === 'SHEEPFOLD_CREATE' ||
          permissionCode === 'SHEEPFOLD_VIEW'
        ) {
          return true;
        }
        return false;
      },
    ),
  };
  const service = new SheepfoldsService(prisma, permissions as never);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.accountRoleGrant.findMany = jest.fn().mockResolvedValue([]);
    prisma.sheepfold.findUnique = jest.fn().mockResolvedValue(pendingSheepfold);
    prisma.sheepfold.findMany = jest.fn().mockResolvedValue([]);
    prisma.sheepfoldDraft.findMany = jest.fn().mockResolvedValue([]);
    tx.sheepfold.findUniqueOrThrow = jest.fn().mockResolvedValue({
      ...pendingSheepfold,
      status: SheepfoldStatus.APPROVED,
    });
    tx.sheepfoldDraft.findUniqueOrThrow = jest.fn().mockResolvedValue({
      ...pendingDraft,
      status: SheepfoldDraftStatus.APPROVED,
    });
    tx.sheepfold.updateMany = jest.fn().mockResolvedValue({ count: 1 });
    tx.sheepfoldDraft.updateMany = jest.fn().mockResolvedValue({ count: 1 });
    tx.sheepfoldAudit.create = jest.fn().mockResolvedValue({});
    tx.accountRoleGrant.create = jest.fn().mockResolvedValue({
      accountId: 'target-account',
    });
    tx.accountRoleGrant.deleteMany = jest.fn().mockResolvedValue({ count: 1 });
  });

  it('lets the principal owner list pending and rejected sheepfolds', async () => {
    await service.findAll(OWNER_ID);
    expect(prisma.sheepfold.findMany).toHaveBeenCalled();
  });

  it('limits draft reads to owners, coproprietors and global admins', async () => {
    prisma.sheepfold.findUnique = jest.fn().mockResolvedValue(pendingSheepfold);
    prisma.sheepfoldDraft.findMany = jest
      .fn()
      .mockResolvedValue([pendingDraft]);

    await expect(service.listDrafts(SHEEPFOLD_ID, OWNER_ID)).resolves.toEqual([
      pendingDraft,
    ]);
    expect(prisma.sheepfoldDraft.findMany).toHaveBeenCalledWith({
      where: { sheepfoldId: SHEEPFOLD_ID },
      orderBy: { createdAt: 'desc' },
    });

    prisma.sheepfold.findUnique = jest.fn().mockResolvedValue({
      ...pendingSheepfold,
      status: SheepfoldStatus.APPROVED,
    });
    prisma.accountRoleGrant.findMany = jest
      .fn()
      .mockResolvedValue([{ role: AccountRole.ADMIN_LEVEL_2, scopeId: null }]);
    await expect(service.listDrafts(SHEEPFOLD_ID, ADMIN_ID)).resolves.toEqual([
      pendingDraft,
    ]);

    prisma.accountRoleGrant.findMany = jest.fn().mockResolvedValue([
      {
        role: AccountRole.SHEEPFOLD_MANAGER,
        scopeId: SHEEPFOLD_ID,
      },
    ]);
    await expect(
      service.listDrafts(SHEEPFOLD_ID, 'manager-account'),
    ).resolves.toEqual([]);

    prisma.accountRoleGrant.findMany = jest
      .fn()
      .mockResolvedValue([
        { role: AccountRole.ADMIN_TECHNICAL, scopeId: null },
      ]);
    await expect(
      service.listDrafts(SHEEPFOLD_ID, 'technical-account'),
    ).resolves.toEqual([]);
  });

  it('lists scoped roles and only searches accounts for authorized managers', async () => {
    prisma.accountRoleGrant.findMany = jest.fn().mockResolvedValue([
      {
        id: 'grant-id',
        accountId: 'target-account',
        role: AccountRole.SHEEPFOLD_MANAGER,
        createdAt: new Date('2026-01-02T00:00:00.000Z'),
        account: {
          id: 'target-account',
          username: 'helper',
          name: 'Helper',
          firstNames: 'Account',
        },
      },
    ]);
    await expect(service.listRoles(SHEEPFOLD_ID, OWNER_ID)).resolves.toEqual([
      {
        id: 'grant-id',
        accountId: 'target-account',
        username: 'helper',
        name: 'Helper',
        firstNames: 'Account',
        role: AccountRole.SHEEPFOLD_MANAGER,
        createdAt: '2026-01-02T00:00:00.000Z',
      },
    ]);

    prisma.accountRoleGrant.findMany = jest.fn().mockResolvedValue([
      {
        role: AccountRole.SHEEPFOLD_MANAGER,
        scopeId: SHEEPFOLD_ID,
      },
    ]);
    await expect(
      service.findRoleCandidates(SHEEPFOLD_ID, 'hel', 'manager-account'),
    ).rejects.toBeInstanceOf(ForbiddenException);

    prisma.accountRoleGrant.findMany = jest.fn().mockResolvedValue([]);
    prisma.account.findMany = jest.fn().mockResolvedValue([
      {
        id: 'target-account',
        username: 'helper',
        name: 'Helper',
        firstNames: 'Account',
      },
    ]);
    await expect(
      service.findRoleCandidates(SHEEPFOLD_ID, ' hel ', OWNER_ID),
    ).resolves.toEqual([
      {
        id: 'target-account',
        username: 'helper',
        name: 'Helper',
        firstNames: 'Account',
      },
    ]);
    expect(prisma.account.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: 'ACTIVE',
          OR: expect.any(Array),
        }),
        take: 20,
      }),
    );
    await expect(
      service.findRoleCandidates(SHEEPFOLD_ID, 'x', OWNER_ID),
    ).rejects.toThrow('La recherche doit contenir entre 2 et 80 caractères.');
  });

  it('warns on a normalized exact duplicate and still creates the record', async () => {
    prisma.account.findUnique = jest.fn().mockResolvedValue({
      name: 'Élodie',
      firstNames: 'Diallo',
    });
    prisma.sheepfold.findMany = jest.fn().mockResolvedValue([
      {
        name: 'Bergerie Étoile',
        ownerAccount: { name: 'Elodie', firstNames: 'Diallo' },
      },
    ]);
    tx.sheepfold.create = jest.fn().mockResolvedValue({
      ...pendingSheepfold,
      duplicateWarning: true,
    });

    await service.create(
      { name: ' bergerie   etoile ', address: ' Dakar ' },
      OWNER_ID,
    );

    expect(tx.sheepfold.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'bergerie   etoile',
          duplicateWarning: true,
        }),
      }),
    );
    expect(prisma.$transaction).toHaveBeenCalled();
  });

  it('allows concurrent similar submissions without a uniqueness failure', async () => {
    prisma.account.findUnique = jest.fn().mockResolvedValue({
      name: 'Aminata',
      firstNames: 'Diallo',
    });
    prisma.sheepfold.findMany = jest.fn().mockResolvedValue([]);
    tx.sheepfold.create = jest.fn().mockResolvedValue(pendingSheepfold);

    await expect(
      Promise.all([
        service.create({ name: 'Bergerie Nord', address: 'Dakar' }, OWNER_ID),
        service.create({ name: 'Bergerie Nord', address: 'Dakar' }, OWNER_ID),
      ]),
    ).resolves.toHaveLength(2);
    expect(tx.sheepfold.create).toHaveBeenCalledTimes(2);
  });

  it('uses a three-character comparison boundary for similar names', async () => {
    prisma.account.findUnique = jest.fn().mockResolvedValue({
      name: 'Current',
      firstNames: 'Owner',
    });
    prisma.sheepfold.findMany = jest.fn().mockResolvedValue([
      {
        name: 'xABC',
        ownerAccount: { name: 'Other', firstNames: 'Person' },
      },
    ]);
    tx.sheepfold.create = jest.fn().mockResolvedValue(pendingSheepfold);
    await service.create({ name: 'abc', address: 'Dakar' }, OWNER_ID);
    expect(tx.sheepfold.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ duplicateWarning: true }),
      }),
    );

    prisma.sheepfold.findMany = jest.fn().mockResolvedValue([
      {
        name: 'xyz',
        ownerAccount: { name: 'Other', firstNames: 'Person' },
      },
    ]);
    tx.sheepfold.create = jest.fn().mockResolvedValue(pendingSheepfold);
    await service.create({ name: 'ab', address: 'Dakar' }, OWNER_ID);
    expect(tx.sheepfold.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ duplicateWarning: false }),
      }),
    );
  });

  it('conceals an unpublished sheepfold from an unrelated account', async () => {
    await expect(
      service.findOne(SHEEPFOLD_ID, 'unrelated-account'),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.findAll(null)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('only exposes approved sheepfolds in a generic account list', async () => {
    prisma.sheepfold.findMany = jest.fn().mockResolvedValue([]);

    await service.findAll('generic-account');

    expect(prisma.sheepfold.findMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { status: SheepfoldStatus.APPROVED },
          { ownerAccountId: 'generic-account' },
        ],
      },
      orderBy: { name: 'asc' },
    });
  });

  it('warns when the owner name is similar even if the sheepfold name is not', async () => {
    prisma.account.findUnique = jest.fn().mockResolvedValue({
      name: 'Aminata',
      firstNames: 'Diallo',
    });
    prisma.sheepfold.findMany = jest.fn().mockResolvedValue([
      {
        name: 'Bergerie Éloignée',
        ownerAccount: { name: 'Aminata', firstNames: 'Diallo' },
      },
    ]);
    tx.sheepfold.create = jest.fn().mockResolvedValue(pendingSheepfold);

    await service.create({ name: 'Ferme Sud', address: 'Dakar' }, OWNER_ID);

    expect(tx.sheepfold.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ duplicateWarning: true }),
      }),
    );
  });

  it('allows the principal owner to read a rejected sheepfold', async () => {
    prisma.sheepfold.findUnique = jest.fn().mockResolvedValue({
      ...pendingSheepfold,
      status: SheepfoldStatus.REJECTED,
    });
    prisma.sheepfold.findMany = jest.fn().mockResolvedValue([]);

    await expect(
      service.findOne(SHEEPFOLD_ID, OWNER_ID),
    ).resolves.toMatchObject({ status: SheepfoldStatus.REJECTED });
  });

  it('hides rejected sheepfolds from unrelated connected accounts', async () => {
    prisma.sheepfold.findUnique = jest.fn().mockResolvedValue({
      ...pendingSheepfold,
      status: SheepfoldStatus.REJECTED,
      ownerAccountId: 'another-owner',
    });

    await expect(
      service.findOne(SHEEPFOLD_ID, 'unrelated-account'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('does not expose an unpublished sheepfold through an unrelated scoped role', async () => {
    prisma.sheepfold.findUnique = jest.fn().mockResolvedValue({
      ...pendingSheepfold,
      ownerAccountId: 'another-owner',
    });
    prisma.accountRoleGrant.findMany = jest
      .fn()
      .mockResolvedValue([
        { role: AccountRole.SHEEPFOLD_MANAGER, scopeId: 'different-sheepfold' },
      ]);

    await expect(
      service.findOne(SHEEPFOLD_ID, 'manager-account'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lets a coproprietor submit edits but not decide them', async () => {
    prisma.sheepfold.findUnique = jest.fn().mockResolvedValue({
      ...pendingSheepfold,
      status: SheepfoldStatus.APPROVED,
    });
    prisma.accountRoleGrant.findMany = jest
      .fn()
      .mockResolvedValue([
        { role: AccountRole.SHEEPFOLD_ADMIN, scopeId: SHEEPFOLD_ID },
      ]);
    tx.sheepfoldDraft.create = jest.fn().mockResolvedValue(pendingDraft);

    await service.update(
      SHEEPFOLD_ID,
      { name: 'Bergerie A modifiée' },
      'coproprietor',
    );

    expect(tx.sheepfoldDraft.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: SheepfoldDraftStatus.PENDING,
          name: 'Bergerie A modifiée',
        }),
      }),
    );
    expect(prisma.sheepfold.update).not.toHaveBeenCalled();

    prisma.accountRoleGrant.findMany = jest
      .fn()
      .mockResolvedValue([
        { role: AccountRole.SHEEPFOLD_ADMIN, scopeId: SHEEPFOLD_ID },
      ]);
    await expect(
      service.moderate(
        SHEEPFOLD_ID,
        'APPROVED',
        'Motif de décision',
        'coproprietor',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('does not allow a scoped manager to modify a sheepfold record', async () => {
    prisma.sheepfold.findUnique = jest.fn().mockResolvedValue({
      ...pendingSheepfold,
      ownerAccountId: 'another-owner',
      status: SheepfoldStatus.APPROVED,
    });
    prisma.accountRoleGrant.findMany = jest
      .fn()
      .mockResolvedValue([
        { role: AccountRole.SHEEPFOLD_MANAGER, scopeId: SHEEPFOLD_ID },
      ]);

    await expect(
      service.update(SHEEPFOLD_ID, { name: 'Unauthorized' }, 'manager'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('audits scoped role assignment and revocation by the principal owner', async () => {
    prisma.sheepfold.findUnique = jest.fn().mockResolvedValue(pendingSheepfold);
    prisma.account.findUnique = jest.fn().mockResolvedValue({
      id: 'target-account',
      status: 'ACTIVE',
    });

    await service.assignRole(
      SHEEPFOLD_ID,
      'target-account',
      'SHEEPFOLD_MANAGER',
      OWNER_ID,
    );
    expect(tx.sheepfoldAudit.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'ROLE_ASSIGNED',
          changes: { accountId: 'target-account', role: 'SHEEPFOLD_MANAGER' },
        }),
      }),
    );

    await expect(
      service.revokeRole(
        SHEEPFOLD_ID,
        'target-account',
        'SHEEPFOLD_MANAGER',
        OWNER_ID,
      ),
    ).resolves.toEqual({ removed: true });
    expect(tx.accountRoleGrant.deleteMany).toHaveBeenCalledWith({
      where: {
        accountId: 'target-account',
        role: AccountRole.SHEEPFOLD_MANAGER,
        scopeId: SHEEPFOLD_ID,
      },
    });
    expect(tx.sheepfoldAudit.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'ROLE_REVOKED' }),
      }),
    );
  });

  it('does not permit removing the principal owner role', async () => {
    prisma.sheepfold.findUnique = jest.fn().mockResolvedValue(pendingSheepfold);

    await expect(
      service.revokeRole(SHEEPFOLD_ID, OWNER_ID, 'SHEEPFOLD_ADMIN', OWNER_ID),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('records an explicit administrative decision and audit entry', async () => {
    prisma.accountRoleGrant.findMany = jest
      .fn()
      .mockResolvedValue([{ role: AccountRole.ADMIN_LEVEL_2, scopeId: null }]);

    await service.moderate(
      SHEEPFOLD_ID,
      'REJECTED',
      'Informations à compléter',
      ADMIN_ID,
    );

    expect(tx.sheepfold.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: SHEEPFOLD_ID, status: SheepfoldStatus.PENDING },
        data: expect.objectContaining({
          status: SheepfoldStatus.REJECTED,
          moderatorAccountId: ADMIN_ID,
          moderationReason: 'Informations à compléter',
          moderatedAt: expect.any(Date),
        }),
      }),
    );
    expect(tx.sheepfoldAudit.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actorAccountId: ADMIN_ID,
          action: 'REJECTED',
          reason: 'Informations à compléter',
        }),
      }),
    );
  });

  it('does not allow a second administrative decision', async () => {
    prisma.accountRoleGrant.findMany = jest
      .fn()
      .mockResolvedValue([{ role: AccountRole.ADMIN_LEVEL_2, scopeId: null }]);
    prisma.sheepfold.findUnique = jest.fn().mockResolvedValue({
      ...pendingSheepfold,
      status: SheepfoldStatus.APPROVED,
    });

    await expect(
      service.moderate(SHEEPFOLD_ID, 'REJECTED', 'Décision', ADMIN_ID),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('applies an approved modification only after moderation', async () => {
    prisma.accountRoleGrant.findMany = jest
      .fn()
      .mockResolvedValue([{ role: AccountRole.ADMIN_LEVEL_2, scopeId: null }]);
    prisma.sheepfold.findUnique = jest.fn().mockResolvedValue({
      ...pendingSheepfold,
      status: SheepfoldStatus.APPROVED,
    });
    prisma.sheepfoldDraft.findUnique = jest
      .fn()
      .mockResolvedValue(pendingDraft);

    await service.moderateDraft(
      SHEEPFOLD_ID,
      DRAFT_ID,
      'APPROVED',
      'Coordonnées vérifiées',
      ADMIN_ID,
    );

    expect(tx.sheepfold.update).toHaveBeenCalledWith({
      where: { id: SHEEPFOLD_ID },
      data: { name: pendingDraft.name, address: pendingDraft.address },
    });
    expect(tx.sheepfoldDraft.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: DRAFT_ID,
          sheepfoldId: SHEEPFOLD_ID,
          status: SheepfoldDraftStatus.PENDING,
        },
      }),
    );
    expect(tx.sheepfoldAudit.create).toHaveBeenCalled();
  });
});
