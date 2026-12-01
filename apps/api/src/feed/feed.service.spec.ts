import { ForbiddenException } from '@nestjs/common';
import { PublicPostStatus, SessionType } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FeedService } from './feed.service';

describe('FeedService', () => {
  const post = {
    id: 'e9ce8483-386b-4e31-b10e-24349c4f640a',
    content: 'Contenu à valider',
    status: PublicPostStatus.PENDING,
    createdAt: new Date('2026-11-30T12:00:00.000Z'),
    author: { username: 'eleveur' },
  };
  const prisma = {
    publicPost: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };
  const service = new FeedService(prisma as unknown as PrismaService);

  beforeEach(() => jest.clearAllMocks());

  it('creates generic account content in the pending moderation state', async () => {
    prisma.publicPost.create.mockResolvedValue(post);

    await expect(
      service.create('account-id', SessionType.GENERIC, 'Contenu à valider'),
    ).resolves.toMatchObject({ status: PublicPostStatus.PENDING });
    expect(prisma.publicPost.create).toHaveBeenCalledWith({
      data: {
        authorAccountId: 'account-id',
        content: 'Contenu à valider',
      },
      include: { author: { select: { username: true } } },
    });
  });

  it('does not let visitors or other session classes publish content', async () => {
    await expect(
      service.create(null, SessionType.GENERIC, 'Texte'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.create('account-id', SessionType.ADMINISTRATOR, 'Texte'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.publicPost.create).not.toHaveBeenCalled();
  });

  it('returns only published posts to the public feed', async () => {
    prisma.publicPost.findMany.mockResolvedValue([
      { ...post, status: PublicPostStatus.PUBLISHED },
    ]);

    await service.findPublished();

    expect(prisma.publicPost.findMany).toHaveBeenCalledWith({
      where: { status: PublicPostStatus.PUBLISHED },
      include: { author: { select: { username: true } } },
      orderBy: { createdAt: 'desc' },
    });
  });
});
