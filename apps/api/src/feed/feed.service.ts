import { PublicPost as PublicPostRecord } from '@ladoumtek/shared';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  PublicPostStatus,
  SessionType,
} from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type PostWithAuthor = Prisma.PublicPostGetPayload<{
  include: { author: { select: { username: true } } };
}>;

@Injectable()
export class FeedService {
  constructor(private readonly prisma: PrismaService) {}

  async findPublished(): Promise<PublicPostRecord[]> {
    const posts = await this.prisma.publicPost.findMany({
      where: { status: PublicPostStatus.PUBLISHED },
      include: { author: { select: { username: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return posts.map((post) => this.toRecord(post));
  }

  async findPending(): Promise<PublicPostRecord[]> {
    const posts = await this.prisma.publicPost.findMany({
      where: { status: PublicPostStatus.PENDING },
      include: { author: { select: { username: true } } },
      orderBy: { createdAt: 'asc' },
    });
    return posts.map((post) => this.toRecord(post));
  }

  async create(
    accountId: string | null,
    sessionType: SessionType,
    content: string,
  ): Promise<PublicPostRecord> {
    if (!accountId || sessionType !== SessionType.GENERIC) {
      throw new ForbiddenException(
        'Une session générique avec un compte est requise pour proposer un contenu.',
      );
    }
    const post = await this.prisma.publicPost.create({
      data: {
        authorAccountId: accountId,
        content,
      },
      include: { author: { select: { username: true } } },
    });
    return this.toRecord(post);
  }

  async moderate(
    id: string,
    status: PublicPostStatus,
    moderatorAccountId: string,
  ): Promise<PublicPostRecord> {
    if (
      status !== PublicPostStatus.PUBLISHED &&
      status !== PublicPostStatus.REJECTED
    ) {
      throw new ConflictException(
        'Un contenu en attente doit être publié ou rejeté.',
      );
    }

    const current = await this.prisma.publicPost.findUnique({
      where: { id },
    });
    if (!current) {
      throw new NotFoundException('Contenu introuvable.');
    }
    if (current.status !== PublicPostStatus.PENDING) {
      throw new ConflictException('Ce contenu a déjà été modéré.');
    }

    const post = await this.prisma.publicPost.update({
      where: { id },
      data: {
        status,
        moderatorAccountId,
        moderatedAt: new Date(),
      },
      include: { author: { select: { username: true } } },
    });
    return this.toRecord(post);
  }

  private toRecord(post: PostWithAuthor): PublicPostRecord {
    return {
      id: post.id,
      content: post.content,
      status: post.status,
      createdAt: post.createdAt.toISOString(),
      author: { username: post.author.username },
    };
  }
}
