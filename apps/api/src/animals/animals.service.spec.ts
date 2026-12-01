import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { AccountRole, Animal, Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AnimalsService } from './animals.service';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

describe('AnimalsService', () => {
  const animal: Animal = {
    id: '7c45bb29-4a47-4be8-8ff5-bfd0439d0ab4',
    earTag: 'LDM-001',
    name: 'Aïcha',
    sex: 'FEMALE',
    birthDate: new Date('2024-02-29T00:00:00.000Z'),
    ownerAccountId: 'account-id',
    sheepfoldId: null,
    fatherId: null,
    motherId: null,
    createdAt: new Date('2026-11-29T10:00:00.000Z'),
    updatedAt: new Date('2026-11-29T10:00:00.000Z'),
  };

  const prisma = {
    animal: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    sheepfold: {
      findUnique: jest.fn(),
    },
    animalTransfer: {
      create: jest.fn(),
      findMany: jest.fn(),
    },
    animalPhoto: {
      count: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    accountRoleGrant: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    animalAudit: {
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  } as unknown as PrismaService;

  let service: AnimalsService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.animal.findUnique = jest.fn().mockResolvedValue(animal);
    prisma.accountRoleGrant.findFirst = jest.fn().mockResolvedValue(null);
    prisma.accountRoleGrant.findMany = jest
      .fn()
      .mockResolvedValue([{ role: AccountRole.ADMIN_LEVEL_1, scopeId: null }]);
    (prisma.$transaction as jest.Mock).mockImplementation(
      (callback: (tx: PrismaService) => unknown) => callback(prisma),
    );
    prisma.sheepfold.findUnique = jest.fn().mockResolvedValue({
      id: 'destination-sheepfold',
    });
    prisma.animal.update = jest.fn().mockResolvedValue(animal);
    prisma.animal.updateMany = jest.fn().mockResolvedValue({ count: 1 });
    prisma.animal.findUniqueOrThrow = jest.fn().mockResolvedValue(animal);
    prisma.animalTransfer.create = jest.fn().mockResolvedValue({});
    prisma.animalAudit.create = jest.fn().mockResolvedValue({});
    prisma.animalPhoto.count = jest.fn().mockResolvedValue(0);
    (prisma.animalPhoto.create as jest.Mock).mockImplementation(({ data }) =>
      Promise.resolve({ ...data, createdAt: new Date() }),
    );
    prisma.animalPhoto.findFirst = jest.fn();
    prisma.animalPhoto.findMany = jest.fn().mockResolvedValue([]);
    prisma.animalPhoto.update = jest.fn();
    prisma.animalPhoto.updateMany = jest.fn().mockResolvedValue({ count: 1 });
    service = new AnimalsService(prisma);
  });

  it('lists animals for an authorized global administrator', async () => {
    prisma.animal.findMany = jest.fn().mockResolvedValue([animal]);

    await expect(service.findAll('account-id')).resolves.toEqual([
      {
        id: animal.id,
        earTag: animal.earTag,
        name: animal.name,
        sex: animal.sex,
        birthDate: '2024-02-29',
        createdAt: animal.createdAt.toISOString(),
        updatedAt: animal.updatedAt.toISOString(),
        sheepfoldId: null,
        fatherId: null,
        motherId: null,
        pedigree: [],
        permissions: {
          canEdit: true,
          canTransfer: true,
          canViewReplacedPhotos: true,
        },
      },
    ]);
    expect(prisma.animal.findMany).toHaveBeenCalledWith({
      include: { sheepfold: true },
      where: undefined,
      orderBy: { earTag: 'asc' },
    });
  });

  it('returns not found when the requested animal does not exist', async () => {
    prisma.animal.findUnique = jest.fn().mockResolvedValue(null);

    await expect(
      service.findOne(animal.id, 'account-id'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects reads without an account, even when a guest session exists', async () => {
    await expect(service.findAll(null)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(service.findOne(animal.id, null)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('does not disclose an animal from another unpublished sheepfold', async () => {
    prisma.animal.findUnique = jest.fn().mockResolvedValue({
      ...animal,
      sheepfoldId: 'other-sheepfold',
      sheepfold: { status: 'PENDING' },
    });
    prisma.accountRoleGrant.findMany = jest.fn().mockResolvedValue([
      {
        role: AccountRole.SHEEPFOLD_MANAGER,
        scopeId: 'my-sheepfold',
      },
    ]);

    await expect(
      service.findOne(animal.id, 'account-id'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('returns transfer history only to users who can read the animal', async () => {
    prisma.animal.findUnique = jest.fn().mockResolvedValue({
      ...animal,
      sheepfoldId: 'approved-sheepfold',
      sheepfold: { status: 'APPROVED' },
    });
    prisma.animalTransfer.findMany = jest.fn().mockResolvedValue([
      {
        id: 'transfer-id',
        fromSheepfoldId: null,
        toSheepfoldId: 'approved-sheepfold',
        performedById: 'account-id',
        createdAt: new Date('2026-01-02T00:00:00.000Z'),
        fromSheepfold: null,
        toSheepfold: { id: 'approved-sheepfold', name: 'Approved Farm' },
      },
    ]);

    await expect(
      service.listTransfers(animal.id, 'account-id'),
    ).resolves.toEqual([
      {
        id: 'transfer-id',
        fromSheepfoldId: null,
        fromSheepfoldName: null,
        toSheepfoldId: 'approved-sheepfold',
        toSheepfoldName: 'Approved Farm',
        performedByAccountId: 'account-id',
        createdAt: '2026-01-02T00:00:00.000Z',
      },
    ]);

    prisma.accountRoleGrant.findMany = jest
      .fn()
      .mockResolvedValue([
        { role: AccountRole.ADMIN_TECHNICAL, scopeId: null },
      ]);
    await expect(
      service.listTransfers(animal.id, 'technical-id'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('filters list results to approved and explicitly scoped sheepfolds', async () => {
    prisma.accountRoleGrant.findMany = jest.fn().mockResolvedValue([
      {
        role: AccountRole.VETERINARIAN,
        scopeId: 'my-sheepfold',
      },
    ]);
    prisma.animal.findMany = jest.fn().mockResolvedValue([]);

    await service.findAll('account-id');

    expect(prisma.animal.findMany).toHaveBeenCalledWith({
      include: { sheepfold: true },
      where: {
        OR: [
          { sheepfold: { status: 'APPROVED' } },
          { sheepfoldId: { in: ['my-sheepfold'] } },
        ],
      },
      orderBy: { earTag: 'asc' },
    });
  });

  it('exposes action capabilities only for the matching scoped role', async () => {
    prisma.accountRoleGrant.findMany = jest.fn().mockResolvedValue([
      {
        role: AccountRole.SHEEPFOLD_MANAGER,
        scopeId: 'managed-sheepfold',
      },
    ]);
    prisma.animal.findMany = jest.fn().mockResolvedValue([
      {
        ...animal,
        sheepfoldId: 'managed-sheepfold',
        sheepfold: {
          status: 'APPROVED',
          ownerAccountId: 'another-owner',
        },
      },
    ]);

    await expect(service.findAll('manager-account')).resolves.toMatchObject([
      {
        permissions: {
          canEdit: true,
          canTransfer: false,
          canViewReplacedPhotos: false,
        },
      },
    ]);
  });

  it('creates an animal with normalized optional values', async () => {
    prisma.animal.create = jest.fn().mockResolvedValue(animal);

    await service.create(
      {
        earTag: '  LDM-001 ',
        name: '  Aïcha  ',
        sex: 'FEMALE',
        birthDate: '2024-02-29',
      },
      'account-id',
    );

    expect(prisma.animal.create).toHaveBeenCalledWith({
      data: {
        earTag: 'LDM-001',
        name: 'Aïcha',
        sex: 'FEMALE',
        birthDate: new Date('2024-02-29T00:00:00.000Z'),
        ownerAccountId: 'account-id',
      },
    });
  });

  it('rejects duplicate ear tags with a conflict error', async () => {
    prisma.animal.create = jest.fn().mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: Prisma.prismaVersion.client,
      }),
    );

    await expect(
      service.create({ earTag: 'LDM-001', sex: 'FEMALE' }, 'account-id'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects a missing or sex-inconsistent parent during creation', async () => {
    prisma.animal.findUnique = jest.fn().mockResolvedValue(null);
    await expect(
      service.create(
        {
          earTag: 'LDM-004',
          sex: 'FEMALE',
          fatherId: 'missing-parent',
        },
        'account-id',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);

    prisma.animal.findUnique = jest
      .fn()
      .mockResolvedValue({ ...animal, sex: 'FEMALE' });
    await expect(
      service.create(
        {
          earTag: 'LDM-005',
          sex: 'FEMALE',
          fatherId: 'female-parent',
        },
        'account-id',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a parent born after the child', async () => {
    prisma.animal.findUnique = jest.fn().mockResolvedValue({
      ...animal,
      sex: 'MALE',
      birthDate: new Date('2024-03-01T00:00:00.000Z'),
      sheepfold: { status: 'APPROVED' },
    });

    await expect(
      service.create(
        {
          earTag: 'LDM-006',
          sex: 'FEMALE',
          birthDate: '2024-02-29',
          fatherId: 'future-father',
        },
        'account-id',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects indirect genealogy cycles during an update', async () => {
    const parent = {
      ...animal,
      id: 'parent-id',
      sex: 'MALE',
      birthDate: new Date('2020-01-01T00:00:00.000Z'),
      fatherId: null,
      motherId: null,
      sheepfold: { status: 'APPROVED' },
    };
    (prisma.animal.findUnique as jest.Mock).mockImplementation(
      ({ where }: { where: { id: string } }) =>
        Promise.resolve(where.id === 'parent-id' ? parent : animal),
    );
    prisma.animal.findMany = jest
      .fn()
      .mockResolvedValue([{ fatherId: animal.id, motherId: null }]);

    await expect(
      service.update(animal.id, { fatherId: parent.id }, 'account-id'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.animal.update).not.toHaveBeenCalled();
  });

  it('allows three ancestor generations and rejects a fourth during creation', async () => {
    const parents = new Map<string, Animal>([
      [
        'father',
        { ...animal, id: 'father', sex: 'MALE', fatherId: 'grandfather' },
      ],
      [
        'grandfather',
        {
          ...animal,
          id: 'grandfather',
          sex: 'MALE',
          fatherId: 'great-grandfather',
        },
      ],
      [
        'great-grandfather',
        { ...animal, id: 'great-grandfather', sex: 'MALE', fatherId: null },
      ],
      [
        'great-great-grandfather',
        {
          ...animal,
          id: 'great-great-grandfather',
          sex: 'MALE',
          fatherId: null,
        },
      ],
    ]);
    (prisma.animal.findUnique as jest.Mock).mockImplementation(({ where }) =>
      Promise.resolve(parents.get(where.id) ?? null),
    );
    (prisma.animal.findMany as jest.Mock).mockImplementation(({ where }) =>
      Promise.resolve(
        where.id.in.flatMap((id: string) => {
          const parent = parents.get(id);
          return parent ? [{ fatherId: parent.fatherId, motherId: null }] : [];
        }),
      ),
    );
    prisma.animal.create = jest.fn().mockResolvedValue(animal);

    await expect(
      service.create(
        { earTag: 'LDM-100', sex: 'FEMALE', fatherId: 'father' },
        'account-id',
      ),
    ).resolves.toBeDefined();

    parents.set('great-grandfather', {
      ...parents.get('great-grandfather')!,
      fatherId: 'great-great-grandfather',
    });
    await expect(
      service.create(
        { earTag: 'LDM-101', sex: 'FEMALE', fatherId: 'father' },
        'account-id',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a direct self-parent relation', async () => {
    await expect(
      service.update(animal.id, { fatherId: animal.id }, 'account-id'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.animal.update).not.toHaveBeenCalled();
  });

  it('exposes the animal and at most three ancestor levels', async () => {
    const root = { ...animal, fatherId: 'parent-1' };
    const ancestors = [
      { ...animal, id: 'parent-1', fatherId: 'parent-2' },
      { ...animal, id: 'parent-2', fatherId: 'parent-3' },
      { ...animal, id: 'parent-3', fatherId: 'parent-4' },
      { ...animal, id: 'parent-4', fatherId: null },
    ];
    prisma.animal.findUnique = jest.fn().mockResolvedValue(root);
    (prisma.animal.findMany as jest.Mock).mockImplementation(
      ({ where }: { where: { id: { in: string[] } } }) =>
        Promise.resolve(
          ancestors.filter((candidate) => where.id.in.includes(candidate.id)),
        ),
    );

    const result = await service.findOne(root.id, 'account-id');

    expect(result.pedigree.map((entry) => entry.generation)).toEqual([1, 2, 3]);
    expect(result.pedigree.map((entry) => entry.id)).toEqual([
      'parent-1',
      'parent-2',
      'parent-3',
    ]);
  });

  it('rejects empty updates instead of issuing a database write', async () => {
    await expect(
      service.update(animal.id, {}, 'account-id'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.animal.update).not.toHaveBeenCalled();
  });

  it('rejects unsupported update-only fields instead of writing an empty update', async () => {
    const unsupportedField = Object.assign(
      { name: undefined },
      { sheepfoldId: 'destination-sheepfold' },
    );

    await expect(
      service.update(animal.id, unsupportedField, 'account-id'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.animal.update).not.toHaveBeenCalled();
  });

  it('updates only supplied fields and allows clearing optional values', async () => {
    prisma.animal.update = jest.fn().mockResolvedValue(animal);

    await service.update(
      animal.id,
      { name: null, birthDate: null },
      'account-id',
    );

    expect(prisma.animal.update).toHaveBeenCalledWith({
      where: { id: animal.id },
      data: { name: null, birthDate: null },
    });
  });

  it('transfers as the source sheepfold owner and atomically records both audits', async () => {
    const sourceAnimal = {
      ...animal,
      sheepfoldId: 'source-sheepfold',
      sheepfold: { ownerAccountId: 'account-id' },
    };
    const movedAnimal = {
      ...animal,
      sheepfoldId: 'destination-sheepfold',
    };
    prisma.animal.findUnique = jest.fn().mockResolvedValue(sourceAnimal);
    prisma.animal.findUniqueOrThrow = jest.fn().mockResolvedValue(movedAnimal);

    await service.transfer(animal.id, 'destination-sheepfold', 'account-id');

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.animal.updateMany).toHaveBeenCalledWith({
      where: { id: animal.id, sheepfoldId: 'source-sheepfold' },
      data: { sheepfoldId: 'destination-sheepfold' },
    });
    expect(prisma.animalTransfer.create).toHaveBeenCalledWith({
      data: {
        animalId: animal.id,
        fromSheepfoldId: 'source-sheepfold',
        toSheepfoldId: 'destination-sheepfold',
        performedById: 'account-id',
      },
    });
    expect(prisma.animalAudit.create).toHaveBeenCalledWith({
      data: {
        animalId: animal.id,
        accountId: 'account-id',
        action: 'TRANSFER',
        changes: {
          fromSheepfoldId: 'source-sheepfold',
          toSheepfoldId: 'destination-sheepfold',
        },
      },
    });
  });

  it('rejects a scoped manager even when the animal is in their sheepfold', async () => {
    prisma.animal.findUnique = jest.fn().mockResolvedValue({
      ...animal,
      sheepfoldId: 'source-sheepfold',
      sheepfold: { ownerAccountId: 'owner-account' },
    });
    prisma.accountRoleGrant.findMany = jest
      .fn()
      .mockResolvedValue([
        { role: AccountRole.SHEEPFOLD_MANAGER, scopeId: 'source-sheepfold' },
      ]);

    await expect(
      service.transfer(animal.id, 'destination-sheepfold', 'account-id'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.animal.updateMany).not.toHaveBeenCalled();
    expect(prisma.animalTransfer.create).not.toHaveBeenCalled();
    expect(prisma.animalAudit.create).not.toHaveBeenCalled();
  });

  it('rejects a non-owner scoped manager for an animal in a different sheepfold', async () => {
    prisma.animal.findUnique = jest.fn().mockResolvedValue({
      ...animal,
      sheepfoldId: 'other-sheepfold',
      sheepfold: { ownerAccountId: 'other-owner' },
    });
    prisma.accountRoleGrant.findMany = jest
      .fn()
      .mockResolvedValue([
        { role: AccountRole.SHEEPFOLD_MANAGER, scopeId: 'my-sheepfold' },
      ]);

    await expect(
      service.transfer(animal.id, 'destination-sheepfold', 'account-id'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.animal.updateMany).not.toHaveBeenCalled();
  });

  it('rejects a transfer when the animal does not exist', async () => {
    prisma.animal.findUnique = jest.fn().mockResolvedValue(null);

    await expect(
      service.transfer(animal.id, 'destination-sheepfold', 'account-id'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.animal.updateMany).not.toHaveBeenCalled();
    expect(prisma.animalTransfer.create).not.toHaveBeenCalled();
  });

  it('rejects a transfer when the destination does not exist', async () => {
    prisma.animal.findUnique = jest.fn().mockResolvedValue({
      ...animal,
      sheepfoldId: 'source-sheepfold',
      sheepfold: { ownerAccountId: 'account-id' },
    });
    prisma.sheepfold.findUnique = jest.fn().mockResolvedValue(null);

    await expect(
      service.transfer(animal.id, 'missing-sheepfold', 'account-id'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.animal.updateMany).not.toHaveBeenCalled();
    expect(prisma.animalTransfer.create).not.toHaveBeenCalled();
  });

  it('does not write transfer history when concurrent membership changes', async () => {
    prisma.animal.findUnique = jest.fn().mockResolvedValue({
      ...animal,
      sheepfoldId: 'source-sheepfold',
      sheepfold: { ownerAccountId: 'account-id' },
    });
    prisma.animal.updateMany = jest.fn().mockResolvedValue({ count: 0 });

    await expect(
      service.transfer(animal.id, 'destination-sheepfold', 'account-id'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.animalTransfer.create).not.toHaveBeenCalled();
    expect(prisma.animalAudit.create).not.toHaveBeenCalled();
  });

  it('lists replaced photos only to global administrators', async () => {
    prisma.animal.findUnique = jest.fn().mockResolvedValue({
      ...animal,
      sheepfoldId: 'my-sheepfold',
      sheepfold: { status: 'APPROVED' },
    });
    prisma.accountRoleGrant.findMany = jest
      .fn()
      .mockResolvedValue([
        { role: AccountRole.SHEEPFOLD_MANAGER, scopeId: 'my-sheepfold' },
      ]);

    await service.listPhotos(animal.id, 'account-id');

    expect(prisma.animalPhoto.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { animalId: animal.id, status: 'ACTIVE' },
      }),
    );

    prisma.accountRoleGrant.findMany = jest
      .fn()
      .mockResolvedValue([{ role: AccountRole.ADMIN_LEVEL_1, scopeId: null }]);
    await service.listPhotos(animal.id, 'admin-account');
    expect(prisma.animalPhoto.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { animalId: animal.id } }),
    );
  });

  it('hides a replaced photo file from non-administrator roles', async () => {
    prisma.animal.findUnique = jest.fn().mockResolvedValue({
      ...animal,
      sheepfoldId: 'my-sheepfold',
      sheepfold: { status: 'APPROVED' },
    });
    prisma.animalPhoto.findFirst = jest.fn().mockResolvedValue({
      id: 'replaced-photo',
      animalId: animal.id,
      importerId: 'importer',
      status: 'REPLACED',
      caption: null,
      storagePath: 'animal-photos/replaced.webp',
      mimeType: 'image/webp',
      isPrimary: false,
      createdAt: new Date(),
    });
    prisma.accountRoleGrant.findMany = jest
      .fn()
      .mockResolvedValue([
        { role: AccountRole.SHEEPFOLD_MANAGER, scopeId: 'my-sheepfold' },
      ]);

    await expect(
      service.getPhotoFile(animal.id, 'replaced-photo', 'account-id'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('requires replacing an existing photo at the 12-photo limit and retains the replaced file', async () => {
    const previousPhotoDir = process.env.ANIMAL_PHOTO_DIR;
    const directory = await mkdtemp(
      path.join(os.tmpdir(), 'ladoumtek-photo-test-'),
    );
    const imageBuffer = await sharp({
      create: {
        width: 1,
        height: 1,
        channels: 3,
        background: 'white',
      },
    })
      .png()
      .toBuffer();
    const replacementPhotoId = 'c37a02b3-69aa-4ba0-a09b-8b5512805e10';
    const retainedPath = path.join(directory, 'animal-photos', 'retained.webp');
    process.env.ANIMAL_PHOTO_DIR = directory;
    await mkdir(path.dirname(retainedPath), { recursive: true });
    await writeFile(retainedPath, 'retained');
    prisma.animalPhoto.count = jest.fn().mockResolvedValue(12);

    const file = {
      buffer: imageBuffer,
      size: imageBuffer.length,
      mimetype: 'image/png',
    } as Express.Multer.File;

    try {
      await expect(
        service.uploadPhoto(animal.id, file, 'account-id'),
      ).rejects.toBeInstanceOf(ConflictException);

      const newPhoto = await service.uploadPhoto(
        animal.id,
        file,
        'account-id',
        'Replacement caption',
        true,
        replacementPhotoId,
      );

      expect(prisma.animalPhoto.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: replacementPhotoId,
            animalId: animal.id,
            status: 'ACTIVE',
          },
          data: { status: 'REPLACED', isPrimary: false },
        }),
      );
      expect(newPhoto).toMatchObject({
        status: 'ACTIVE',
        caption: 'Replacement caption',
        isPrimary: true,
        importerAccountId: 'account-id',
      });
      expect(existsSync(path.join(directory, newPhoto.storagePath))).toBe(true);
      expect(existsSync(retainedPath)).toBe(true);
    } finally {
      if (previousPhotoDir === undefined) {
        delete process.env.ANIMAL_PHOTO_DIR;
      } else {
        process.env.ANIMAL_PHOTO_DIR = previousPhotoDir;
      }
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('maps a missing update target to a not-found error', async () => {
    prisma.animal.update = jest.fn().mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Record not found', {
        code: 'P2025',
        clientVersion: Prisma.prismaVersion.client,
      }),
    );

    await expect(
      service.update(animal.id, { name: 'Updated' }, 'account-id'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
