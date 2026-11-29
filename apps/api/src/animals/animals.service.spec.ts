import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Animal, Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AnimalsService } from './animals.service';

describe('AnimalsService', () => {
  const animal: Animal = {
    id: '7c45bb29-4a47-4be8-8ff5-bfd0439d0ab4',
    earTag: 'LDM-001',
    name: 'Aïcha',
    sex: 'FEMALE',
    birthDate: new Date('2024-02-29T00:00:00.000Z'),
    ownerAccountId: null,
    createdAt: new Date('2026-11-29T10:00:00.000Z'),
    updatedAt: new Date('2026-11-29T10:00:00.000Z'),
  };

  const prisma = {
    animal: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  } as unknown as PrismaService;

  let service: AnimalsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AnimalsService(prisma);
  });

  it('lists animals in ear-tag order and serializes date fields', async () => {
    prisma.animal.findMany = jest.fn().mockResolvedValue([animal]);

    await expect(service.findAll()).resolves.toEqual([
      {
        id: animal.id,
        earTag: animal.earTag,
        name: animal.name,
        sex: animal.sex,
        birthDate: '2024-02-29',
        createdAt: animal.createdAt.toISOString(),
        updatedAt: animal.updatedAt.toISOString(),
      },
    ]);
    expect(prisma.animal.findMany).toHaveBeenCalledWith({
      orderBy: { earTag: 'asc' },
    });
  });

  it('returns a not-found error when the requested animal does not exist', async () => {
    prisma.animal.findUnique = jest.fn().mockResolvedValue(null);

    await expect(service.findOne(animal.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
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

  it('rejects empty updates instead of issuing a database write', async () => {
    await expect(service.update(animal.id, {})).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.animal.update).not.toHaveBeenCalled();
  });

  it('updates only supplied fields and allows clearing optional values', async () => {
    prisma.animal.update = jest.fn().mockResolvedValue(animal);

    await service.update(animal.id, { name: null, birthDate: null });

    expect(prisma.animal.update).toHaveBeenCalledWith({
      where: { id: animal.id },
      data: { name: null, birthDate: null },
    });
  });

  it('maps a missing update target to a not-found error', async () => {
    prisma.animal.update = jest.fn().mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Record not found', {
        code: 'P2025',
        clientVersion: Prisma.prismaVersion.client,
      }),
    );

    await expect(
      service.update(animal.id, { name: 'Updated' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
