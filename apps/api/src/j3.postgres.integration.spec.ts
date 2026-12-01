import {
  AccountRole,
  AccountStatus,
  AnimalPhotoStatus,
  BreederStatus,
  SheepfoldStatus,
} from './generated/prisma/client';
import { AnimalsService } from './animals/animals.service';
import { PrismaService } from './prisma/prisma.service';
import { SheepfoldsService } from './sheepfolds/sheepfolds.service';
import { randomUUID } from 'node:crypto';

const databaseUrl = process.env.J3_TEST_DATABASE_URL;
const disposableDatabase = (() => {
  if (!databaseUrl) return false;
  if (process.env.J3_TEST_DATABASE_DISPOSABLE !== 'true') {
    throw new Error(
      'J3 PostgreSQL tests require the disposable database test runner.',
    );
  }
  const parsed = new URL(databaseUrl);
  if (
    !['127.0.0.1', 'localhost'].includes(parsed.hostname) ||
    parsed.pathname !== '/ladoumtek_j3_test'
  ) {
    throw new Error(
      'J3 PostgreSQL tests only run against the local ladoumtek_j3_test database.',
    );
  }
  return true;
})();
const describeWithDisposableDatabase = disposableDatabase
  ? describe
  : describe.skip;

const legacyAnimalId = 'c580bbbe-c067-4b2d-9354-f846a66435b1';

describeWithDisposableDatabase('J3 disposable PostgreSQL integration', () => {
  let prisma: PrismaService;
  let animals: AnimalsService;
  let sheepfolds: SheepfoldsService;
  let ownerAccountId: string;
  let otherAccountId: string;
  let managerAccountId: string;
  let veterinarianAccountId: string;
  let admin1AccountId: string;
  let admin2AccountId: string;
  let admin3AccountId: string;
  let technicalAdminAccountId: string;
  const accountIds: string[] = [];
  const sheepfoldIds: string[] = [];
  const animalIds: string[] = [];
  const previousDatabaseUrl = process.env.DATABASE_URL;

  async function createAccount(label: string): Promise<string> {
    const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
    const username = `j3${label}${suffix}`.slice(0, 32);
    const account = await prisma.account.create({
      data: {
        username,
        passwordHash: 'unused-in-integration-tests',
        name: 'J3 Test',
        firstNames: label,
        address: 'Disposable PostgreSQL test',
        phone: '+10000000000',
        email: `${username}@example.test`,
        professionalSituation: 'Integration test',
        breederStatus: BreederStatus.AMATEUR,
        status: AccountStatus.ACTIVE,
      },
    });
    accountIds.push(account.id);
    return account.id;
  }

  async function createSheepfold(ownerId: string, name: string) {
    const sheepfold = await sheepfolds.create(
      { name, address: 'Test address' },
      ownerId,
    );
    sheepfoldIds.push(sheepfold.id);
    return sheepfold;
  }

  async function approveSheepfold(id: string, moderatorId: string) {
    await sheepfolds.moderate(
      id,
      'APPROVED',
      'Validé dans le test PostgreSQL',
      moderatorId,
    );
  }

  beforeAll(async () => {
    process.env.DATABASE_URL = databaseUrl;
    prisma = new PrismaService();
    await prisma.$connect();
    const permissions = {
      hasPermission: jest.fn(
        async (accountId: string, permissionCode: string, scopeId?: string) => {
          void scopeId;
          if (permissionCode === 'SHEEPFOLD_CREATE') return true;
          if (accountId === technicalAdminAccountId) return true;
          if (accountId === ownerAccountId) return true;
          if (
            [admin1AccountId, admin2AccountId, admin3AccountId].includes(
              accountId,
            )
          ) {
            return true;
          }
          if (
            accountId === managerAccountId &&
            [
              'ANIMAL_VIEW',
              'ANIMAL_UPDATE',
              'ANIMAL_PHOTO_VIEW',
              'SHEEPFOLD_VIEW',
            ].includes(permissionCode)
          ) {
            return true;
          }
          if (
            accountId === otherAccountId &&
            ['SHEEPFOLD_VIEW', 'ANIMAL_VIEW', 'ANIMAL_PHOTO_VIEW'].includes(
              permissionCode,
            )
          ) {
            return true;
          }
          if (
            accountId === admin1AccountId &&
            permissionCode === 'SHEEPFOLD_MODERATE'
          ) {
            return true;
          }
          return false;
        },
      ),
    };
    animals = new AnimalsService(prisma, permissions as never);
    sheepfolds = new SheepfoldsService(prisma, permissions as never);

    ownerAccountId = await createAccount('owner');
    otherAccountId = await createAccount('other');
    managerAccountId = await createAccount('manager');
    veterinarianAccountId = await createAccount('vet');
    admin1AccountId = await createAccount('admin1');
    admin2AccountId = await createAccount('admin2');
    admin3AccountId = await createAccount('admin3');
    technicalAdminAccountId = await createAccount('technical');

    for (const [accountId, role] of [
      [admin1AccountId, AccountRole.ADMIN_LEVEL_1],
      [admin2AccountId, AccountRole.ADMIN_LEVEL_2],
      [admin3AccountId, AccountRole.ADMIN_LEVEL_3],
      [technicalAdminAccountId, AccountRole.ADMIN_TECHNICAL],
    ] as const) {
      await prisma.accountRoleGrant.create({
        data: { accountId, role, assignedByAccountId: accountId },
      });
    }
  }, 120_000);

  afterAll(async () => {
    if (prisma) {
      if (animalIds.length > 0) {
        await prisma.animal.deleteMany({
          where: {
            OR: [
              { id: { in: animalIds } },
              ...(sheepfoldIds.length > 0
                ? [{ sheepfoldId: { in: sheepfoldIds } }]
                : []),
            ],
          },
        });
      }
      if (sheepfoldIds.length > 0) {
        await prisma.sheepfold.deleteMany({
          where: { id: { in: sheepfoldIds } },
        });
      }
      if (accountIds.length > 0) {
        await prisma.sheepfold.deleteMany({
          where: { ownerAccountId: { in: accountIds } },
        });
      }
      if (accountIds.length > 0) {
        await prisma.account.deleteMany({
          where: { id: { in: accountIds } },
        });
      }
      await prisma.$disconnect();
    }
    if (previousDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = previousDatabaseUrl;
    }
  });

  it('preserves the J2 animal while applying the J3 schema', async () => {
    await expect(
      prisma.animal.findUniqueOrThrow({ where: { id: legacyAnimalId } }),
    ).resolves.toMatchObject({
      earTag: 'J2-LEGACY-KEEP',
      name: 'J2 legacy record',
      sex: 'FEMALE',
      ownerAccountId: 'f7000000-0000-4000-8000-000000000001',
      sheepfoldId: null,
      fatherId: null,
      motherId: null,
    });
  });

  it('enforces sheepfold visibility, ownership, and moderation hierarchy', async () => {
    const pending = await createSheepfold(ownerAccountId, 'J3 Source Farm');

    await expect(
      sheepfolds.findAll(technicalAdminAccountId),
    ).resolves.toBeDefined();
    await expect(
      sheepfolds.findOne(pending.id, technicalAdminAccountId),
    ).resolves.toBeDefined();
    await expect(
      sheepfolds.create(
        { name: 'Technical account submission', address: 'Test address' },
        technicalAdminAccountId,
      ),
    ).resolves.toBeDefined();
    await expect(
      sheepfolds.findOne(pending.id, ownerAccountId),
    ).resolves.toMatchObject({ status: SheepfoldStatus.PENDING });
    await expect(
      sheepfolds.findOne(pending.id, otherAccountId),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      sheepfolds.moderate(
        pending.id,
        'APPROVED',
        'Decision Niveau 1',
        admin1AccountId,
      ),
    ).resolves.toBeDefined();
    await expect(
      sheepfolds.moderate(
        pending.id,
        'APPROVED',
        'Rôle technique sans accès métier',
        technicalAdminAccountId,
      ),
    ).rejects.toMatchObject({ status: 409 });

    await prisma.sheepfold.update({
      where: { id: pending.id },
      data: {
        status: SheepfoldStatus.APPROVED,
        moderatorAccountId: admin2AccountId,
      },
    });
    await expect(
      sheepfolds.findOne(pending.id, otherAccountId),
    ).resolves.toMatchObject({ status: SheepfoldStatus.APPROVED });

    await sheepfolds.assignRole(
      pending.id,
      managerAccountId,
      'SHEEPFOLD_MANAGER',
      ownerAccountId,
    );
    await sheepfolds.assignRole(
      pending.id,
      veterinarianAccountId,
      'VETERINARIAN',
      ownerAccountId,
    );
    await expect(
      sheepfolds.update(pending.id, { name: 'Manager edit' }, managerAccountId),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      sheepfolds.revokeRole(
        pending.id,
        veterinarianAccountId,
        'VETERINARIAN',
        ownerAccountId,
      ),
    ).resolves.toEqual({ removed: true });
    await expect(
      sheepfolds.revokeRole(
        pending.id,
        ownerAccountId,
        'SHEEPFOLD_ADMIN',
        ownerAccountId,
      ),
    ).rejects.toMatchObject({ status: 409 });

    const draft = await sheepfolds.update(
      pending.id,
      { name: 'J3 Source Farm Updated' },
      ownerAccountId,
    );
    expect(draft.status).toBe('PENDING');
    await expect(
      sheepfolds.listDrafts(pending.id, ownerAccountId),
    ).resolves.toMatchObject([
      expect.objectContaining({ id: draft.id, status: 'PENDING' }),
    ]);
    await expect(
      sheepfolds.listDrafts(pending.id, managerAccountId),
    ).resolves.toEqual([]);
    await expect(
      sheepfolds.findOne(pending.id, otherAccountId),
    ).resolves.toMatchObject({ drafts: [] });
    await expect(
      sheepfolds.findOne(pending.id, ownerAccountId),
    ).resolves.toMatchObject({
      drafts: [expect.objectContaining({ id: draft.id })],
    });

    await sheepfolds.moderateDraft(
      pending.id,
      draft.id,
      'APPROVED',
      'Modification validée',
      admin3AccountId,
    );
    await expect(
      prisma.sheepfold.findUniqueOrThrow({ where: { id: pending.id } }),
    ).resolves.toMatchObject({ name: 'J3 Source Farm Updated' });

    const rejected = await createSheepfold(ownerAccountId, 'J3 Rejected Farm');
    await sheepfolds.moderate(
      rejected.id,
      'REJECTED',
      'À compléter',
      admin3AccountId,
    );
    await expect(
      sheepfolds.findOne(rejected.id, otherAccountId),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      sheepfolds.findOne(rejected.id, ownerAccountId),
    ).resolves.toMatchObject({ status: SheepfoldStatus.REJECTED });
  });

  it('transfers animals atomically and preserves genealogy, audit, and photo history', async () => {
    const source = await createSheepfold(ownerAccountId, 'J3 Transfer Source');
    const destination = await createSheepfold(
      otherAccountId,
      'J3 Transfer Destination',
    );
    await approveSheepfold(source.id, admin2AccountId);
    await approveSheepfold(destination.id, admin2AccountId);
    await sheepfolds.assignRole(
      source.id,
      managerAccountId,
      'SHEEPFOLD_MANAGER',
      ownerAccountId,
    );
    await sheepfolds.assignRole(
      source.id,
      veterinarianAccountId,
      'VETERINARIAN',
      ownerAccountId,
    );

    const father = await animals.create(
      {
        earTag: `J3-F-${randomUUID().slice(0, 8)}`,
        sex: 'MALE',
        birthDate: '2018-01-01',
        sheepfoldId: source.id,
      },
      ownerAccountId,
    );
    animalIds.push(father.id);
    const child = await animals.create(
      {
        earTag: `J3-C-${randomUUID().slice(0, 8)}`,
        sex: 'FEMALE',
        birthDate: '2021-01-01',
        sheepfoldId: source.id,
        fatherId: father.id,
      },
      ownerAccountId,
    );
    animalIds.push(child.id);

    await expect(
      animals.findAll(technicalAdminAccountId),
    ).resolves.toBeDefined();
    await expect(
      animals.findOne(child.id, technicalAdminAccountId),
    ).resolves.toBeDefined();
    await expect(
      animals.create(
        {
          earTag: `J3-X-${randomUUID().slice(0, 8)}`,
          sex: 'FEMALE',
          sheepfoldId: source.id,
        },
        technicalAdminAccountId,
      ),
    ).resolves.toBeDefined();
    await expect(
      animals.transfer(child.id, destination.id, managerAccountId),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      animals.transfer(child.id, destination.id, veterinarianAccountId),
    ).rejects.toMatchObject({ status: 403 });
    expect(
      await prisma.animalTransfer.count({ where: { animalId: child.id } }),
    ).toBe(0);

    await animals.transfer(child.id, destination.id, ownerAccountId);
    await animals.transfer(child.id, source.id, admin1AccountId);

    await expect(
      prisma.animal.findUniqueOrThrow({ where: { id: child.id } }),
    ).resolves.toMatchObject({
      sheepfoldId: source.id,
      fatherId: father.id,
    });
    await expect(
      prisma.animalTransfer.findMany({
        where: { animalId: child.id },
        orderBy: { createdAt: 'asc' },
      }),
    ).resolves.toMatchObject([
      { fromSheepfoldId: source.id, toSheepfoldId: destination.id },
      { fromSheepfoldId: destination.id, toSheepfoldId: source.id },
    ]);
    await expect(
      animals.listTransfers(child.id, ownerAccountId),
    ).resolves.toMatchObject([
      {
        fromSheepfoldName: 'J3 Transfer Destination',
        toSheepfoldName: 'J3 Transfer Source',
      },
      {
        fromSheepfoldName: 'J3 Transfer Source',
        toSheepfoldName: 'J3 Transfer Destination',
      },
    ]);
    expect(
      await prisma.animalAudit.count({
        where: { animalId: child.id, action: 'TRANSFER' },
      }),
    ).toBe(2);

    await prisma.animalPhoto.create({
      data: {
        animalId: child.id,
        importerId: ownerAccountId,
        status: AnimalPhotoStatus.REPLACED,
        storagePath: `animal-photos/${randomUUID()}.webp`,
        mimeType: 'image/webp',
      },
    });
    await prisma.animalPhoto.create({
      data: {
        animalId: child.id,
        importerId: ownerAccountId,
        status: AnimalPhotoStatus.ACTIVE,
        storagePath: `animal-photos/${randomUUID()}.webp`,
        mimeType: 'image/webp',
        isPrimary: true,
      },
    });

    await expect(
      animals.listPhotos(child.id, managerAccountId),
    ).resolves.toHaveLength(1);
    await expect(
      animals.listPhotos(child.id, admin1AccountId),
    ).resolves.toHaveLength(1);
    await expect(
      animals.listPhotos(child.id, technicalAdminAccountId),
    ).resolves.toBeDefined();
  });
});
