import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { PermissionService } from './permission.service';

describe('PermissionService', () => {
  function createService(data: Record<string, unknown>) {
    const permissionAuditCreate = jest.fn();
    const accountPermissionCreate = jest
      .fn()
      .mockResolvedValue({ id: 'assignment-1' });
    const accountPermissionUpdate = jest
      .fn()
      .mockResolvedValue({ id: 'assignment-1' });
    const prisma = {
      accountPermissionProfile: {
        findMany: jest.fn().mockResolvedValue(data.assignments ?? []),
        findFirst: jest.fn().mockResolvedValue(data.existing ?? null),
        create: accountPermissionCreate,
        update: accountPermissionUpdate,
      },
      account: {
        findUnique: jest
          .fn()
          .mockResolvedValue(data.actorAccount ?? data.account ?? null),
      },
      permissionProfile: {
        findUnique: jest.fn().mockResolvedValue(data.profile ?? null),
        findMany: jest.fn().mockResolvedValue([]),
      },
      permission: {
        findUnique: jest.fn().mockResolvedValue(data.permission ?? null),
      },
      permissionModule: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      permissionProfileGrant: {
        create: jest.fn(),
        deleteMany: jest.fn(),
      },
      permissionAudit: {
        create: permissionAuditCreate,
        findMany: jest.fn().mockResolvedValue(data.history ?? []),
      },
      $transaction: jest.fn(
        async (
          callback: (tx: {
            accountPermissionProfile: { create: jest.Mock; update: jest.Mock };
            permissionAudit: { create: jest.Mock };
          }) => Promise<unknown>,
        ): Promise<unknown> =>
          callback({
            accountPermissionProfile: {
              create: accountPermissionCreate,
              update: accountPermissionUpdate,
            },
            permissionAudit: {
              create: permissionAuditCreate,
            },
          }),
      ),
    };
    return { service: new PermissionService(prisma as never), prisma };
  }

  it('refuse les comptes sans profil', async () => {
    const { service } = createService({ assignments: [] });
    await expect(
      service.hasPermission('account-1', 'animals.view'),
    ).resolves.toBe(false);
  });

  it('refuse les profils désactivés', async () => {
    const { service } = createService({
      assignments: [],
    });
    await expect(
      service.hasPermission('account-1', 'animals.view'),
    ).resolves.toBe(false);
  });

  it('cumule les permissions de plusieurs profils actifs', async () => {
    const { service } = createService({
      assignments: [
        {
          scope: 'GLOBAL',
          scopeId: null,
          profile: {
            active: true,
            grants: [{ permission: { code: 'animals.view', active: true } }],
          },
        },
        {
          scope: 'SHEEPFOLD',
          scopeId: 'farm-1',
          profile: {
            active: true,
            grants: [
              { permission: { code: 'animals.manage_owned', active: true } },
            ],
          },
        },
      ],
    });
    await expect(
      service.hasPermission('account-1', 'animals.view'),
    ).resolves.toBe(true);
    await expect(
      service.hasPermission('account-1', 'animals.manage_owned', 'farm-1'),
    ).resolves.toBe(true);
    await expect(
      service.hasPermission('account-1', 'animals.manage_owned', 'farm-2'),
    ).resolves.toBe(false);
  });

  it('impose une permission personnelle pour Louma', async () => {
    const { service } = createService({
      assignments: [
        {
          scope: 'PERSONAL',
          scopeId: null,
          profile: {
            active: true,
            grants: [{ permission: { code: 'louma.manage' } }],
          },
        },
      ],
    });
    await expect(
      service.hasPermission('account-1', 'louma.manage', 'account-1'),
    ).resolves.toBe(true);
    await expect(
      service.hasPermission('account-1', 'louma.manage', 'account-2'),
    ).resolves.toBe(false);
  });

  it('interdit l’autosurélévation directe', async () => {
    const { service } = createService({
      actorAccount: {
        status: 'ACTIVE',
        permissionProfiles: [{ profile: { code: 'ADMIN_LEVEL_2' } }],
      },
    });
    await expect(
      service.assignProfile(
        'account-1',
        'account-1',
        'ADMIN_LEVEL_3',
        'GLOBAL',
        undefined,
        'Test',
        true,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('interdit au Niveau 3 de modifier le profil technique', async () => {
    const { service } = createService({
      actorAccount: {
        status: 'ACTIVE',
        permissionProfiles: [{ profile: { code: 'ADMIN_LEVEL_3' } }],
      },
      profile: {
        id: 'profile-technical',
        code: 'ADMIN_TECHNICAL',
        active: true,
      },
      permission: { id: 'permission-1', code: 'settings.manage' },
    });
    await expect(
      service.updatePermission(
        'account-1',
        'ADMIN_TECHNICAL',
        'settings.manage',
        true,
        'Test',
        true,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuse une attribution de profil supérieur à son acteur', async () => {
    const { service } = createService({
      actorAccount: {
        status: 'ACTIVE',
        permissionProfiles: [{ profile: { code: 'ADMIN_LEVEL_2' } }],
      },
    });
    await expect(
      service.assignProfile(
        'account-1',
        'account-2',
        'ADMIN_LEVEL_3',
        'GLOBAL',
        undefined,
        'Test',
        true,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('exige le périmètre pour un profil de bergerie', async () => {
    const { service } = createService({
      actorAccount: {
        status: 'ACTIVE',
        permissionProfiles: [{ profile: { code: 'ADMIN_TECHNICAL' } }],
      },
    });
    await expect(
      service.assignProfile(
        'actor',
        'account-2',
        'SHEEPFOLD_ADMIN',
        'SHEEPFOLD',
        undefined,
        'Test',
        true,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('registre une attribution en audit', async () => {
    const { service, prisma } = createService({
      actorAccount: {
        status: 'ACTIVE',
        permissionProfiles: [{ profile: { code: 'ADMIN_TECHNICAL' } }],
      },
      account: { id: 'account-2', status: 'ACTIVE' },
      profile: { id: 'profile-1', code: 'SHEEPFOLD_ADMIN', active: true },
    });
    await service.assignProfile(
      'actor',
      'account-2',
      'SHEEPFOLD_ADMIN',
      'SHEEPFOLD',
      'farm-1',
      'Désignation test',
      true,
    );
    expect(prisma.permissionAudit.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'PROFILE_ASSIGNED',
          reason: 'Désignation test',
        }),
      }),
    );
  });

  it('refuse la révocation du profil technique à soi-même', async () => {
    const { service } = createService({
      actorAccount: {
        status: 'ACTIVE',
        permissionProfiles: [{ profile: { code: 'ADMIN_TECHNICAL' } }],
      },
    });
    await expect(
      service.revokeProfile(
        'account-1',
        'account-1',
        'ADMIN_TECHNICAL',
        'GLOBAL',
        undefined,
        'Test',
        true,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('reste soumis au périmètre bergerie A contre bergerie B', async () => {
    const { service } = createService({
      assignments: [
        {
          scope: 'SHEEPFOLD',
          scopeId: 'farm-a',
          profile: {
            active: true,
            grants: [{ permission: { code: 'ANIMAL_UPDATE' } }],
          },
        },
      ],
    });
    await expect(
      service.hasPermission('account-1', 'ANIMAL_UPDATE', 'farm-a'),
    ).resolves.toBe(true);
    await expect(
      service.hasPermission('account-1', 'ANIMAL_UPDATE', 'farm-b'),
    ).resolves.toBe(false);
  });

  it('n’attribue pas une nouvelle permission par défaut', async () => {
    const { service } = createService({
      assignments: [
        {
          scope: 'GLOBAL',
          scopeId: null,
          profile: {
            active: true,
            grants: [{ permission: { code: 'ANIMAL_VIEW' } }],
          },
        },
      ],
    });
    await expect(
      service.hasPermission('account-1', 'ANIMAL_DELETE'),
    ).resolves.toBe(false);
  });
});
