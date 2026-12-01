import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AccountRole,
  SheepfoldStatus,
  SheepfoldDraftStatus,
  AccountStatus,
  Prisma,
} from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSheepfoldDto, UpdateSheepfoldDto } from './dto/sheepfold.dto';
import { PermissionService } from '../auth/permission.service';

@Injectable()
export class SheepfoldsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionService,
  ) {}

  async create(input: CreateSheepfoldDto, accountId: string | null) {
    if (!accountId) {
      throw new ForbiddenException('Un compte actif est requis.');
    }
    if (
      !(await this.permissions.hasPermission(accountId, 'SHEEPFOLD_CREATE'))
    ) {
      throw new ForbiddenException(
        'Habilitation insuffisante pour créer une bergerie.',
      );
    }
    const [owner, existing] = await Promise.all([
      this.prisma.account.findUnique({
        where: { id: accountId },
        select: { name: true, firstNames: true },
      }),
      this.prisma.sheepfold.findMany({
        include: {
          ownerAccount: { select: { name: true, firstNames: true } },
        },
      }),
    ]);
    if (!owner) throw new NotFoundException('Compte introuvable.');
    const ownerName = `${owner.name} ${owner.firstNames}`;
    const normalizedName = this.normalizeDuplicateValue(input.name);
    const normalizedOwnerName = this.normalizeDuplicateValue(ownerName);
    const duplicateWarning = existing.some((candidate) => {
      const candidateName = this.normalizeDuplicateValue(candidate.name);
      const candidateOwner = this.normalizeDuplicateValue(
        `${candidate.ownerAccount.name} ${candidate.ownerAccount.firstNames}`,
      );
      const exact =
        normalizedName === candidateName &&
        normalizedOwnerName === candidateOwner;
      return (
        exact ||
        this.sharesTrigram(normalizedName, candidateName) ||
        this.sharesTrigram(normalizedOwnerName, candidateOwner)
      );
    });
    return this.prisma.$transaction(async (tx) => {
      const sheepfold = await tx.sheepfold.create({
        data: {
          name: input.name.trim(),
          address: input.address.trim(),
          ownerAccountId: accountId,
          duplicateWarning,
        },
      });
      await tx.accountRoleGrant.create({
        data: {
          accountId,
          role: AccountRole.SHEEPFOLD_ADMIN,
          scopeId: sheepfold.id,
          assignedByAccountId: accountId,
        },
      });
      const profile = await tx.permissionProfile.findUnique({
        where: { code: 'SHEEPFOLD_ADMIN' },
        select: { id: true },
      });
      if (profile) {
        await tx.accountPermissionProfile.create({
          data: {
            accountId,
            profileId: profile.id,
            scope: 'SHEEPFOLD',
            scopeId: sheepfold.id,
            active: true,
            assignedByAccountId: accountId,
          },
        });
      }
      await tx.sheepfoldAudit.create({
        data: {
          sheepfoldId: sheepfold.id,
          actorAccountId: accountId,
          action: 'SUBMITTED',
          changes: {
            name: sheepfold.name,
            address: sheepfold.address,
            duplicateWarning,
          },
        },
      });
      return sheepfold;
    });
  }

  async findAll(accountId: string | null) {
    if (!accountId) {
      throw new ForbiddenException('Un compte actif est requis.');
    }
    if (await this.permissions.hasPermission(accountId, 'SHEEPFOLD_VIEW')) {
      const globalView = await this.permissions.hasPermission(
        accountId,
        'sheepfolds.manage',
      );
      if (globalView) {
        return this.prisma.sheepfold.findMany({
          orderBy: { name: 'asc' },
        });
      }
    }
    const scopedAssignments =
      await this.prisma.accountPermissionProfile.findMany({
        where: {
          accountId,
          active: true,
          scope: 'SHEEPFOLD',
          scopeId: { not: null },
          profile: { active: true },
        },
        select: { scopeId: true },
      });
    const scopedIds = scopedAssignments
      .map((assignment) => assignment.scopeId)
      .filter((scopeId): scopeId is string => scopeId !== null);
    return this.prisma.sheepfold.findMany({
      where: {
        OR: [
          { status: SheepfoldStatus.APPROVED },
          { ownerAccountId: accountId },
          ...(scopedIds.length > 0 ? [{ id: { in: scopedIds } }] : []),
        ],
      },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string, accountId: string | null) {
    if (!accountId) {
      throw new ForbiddenException('Un compte actif est requis.');
    }
    const sheepfold = await this.prisma.sheepfold.findUnique({
      where: { id },
      include: { animals: true },
    });
    if (!sheepfold) throw new NotFoundException('Bergerie introuvable.');
    const globalAdmin = await this.permissions.hasPermission(
      accountId,
      'sheepfolds.manage',
    );
    const canView = await this.permissions.hasPermission(
      accountId,
      'SHEEPFOLD_VIEW',
      id,
    );
    if (!canView) {
      throw new NotFoundException('Bergerie introuvable.');
    }
    const isOwner = sheepfold.ownerAccountId === accountId;
    if (
      sheepfold.status !== SheepfoldStatus.APPROVED &&
      !globalAdmin &&
      !(await this.permissions.hasPermission(
        accountId,
        'SHEEPFOLD_UPDATE',
        id,
      )) &&
      !isOwner
    ) {
      throw new NotFoundException('Bergerie introuvable.');
    }
    const canSeeDrafts =
      globalAdmin ||
      isOwner ||
      (await this.permissions.hasPermission(accountId, 'SHEEPFOLD_UPDATE', id));
    const drafts = canSeeDrafts
      ? await this.prisma.sheepfoldDraft.findMany({
          where: { sheepfoldId: id },
          orderBy: { createdAt: 'desc' },
        })
      : [];
    return { ...sheepfold, drafts };
  }

  async listDrafts(id: string, accountId: string | null) {
    if (!accountId) {
      throw new ForbiddenException('Un compte actif est requis.');
    }
    const sheepfold = await this.prisma.sheepfold.findUnique({
      where: { id },
      select: { id: true, ownerAccountId: true, status: true },
    });
    if (!sheepfold) throw new NotFoundException('Bergerie introuvable.');
    const globalAdmin = await this.permissions.hasPermission(
      accountId,
      'sheepfolds.manage',
    );
    const scoped = await this.permissions.hasPermission(
      accountId,
      'SHEEPFOLD_VIEW',
      id,
    );
    const isOwner = sheepfold.ownerAccountId === accountId;
    if (
      sheepfold.status !== SheepfoldStatus.APPROVED &&
      !globalAdmin &&
      !scoped &&
      !isOwner
    ) {
      throw new NotFoundException('Bergerie introuvable.');
    }
    const canSeeDrafts =
      globalAdmin ||
      isOwner ||
      (await this.permissions.hasPermission(accountId, 'SHEEPFOLD_UPDATE', id));
    if (!canSeeDrafts) return [];
    return this.prisma.sheepfoldDraft.findMany({
      where: { sheepfoldId: id },
      orderBy: { createdAt: 'desc' },
    });
  }

  async listRoles(id: string, actorAccountId: string | null) {
    if (!actorAccountId) {
      throw new ForbiddenException('Un compte actif est requis.');
    }
    await this.requireRoleAssignmentAccess(id, actorAccountId);
    const grants = await this.prisma.accountRoleGrant.findMany({
      where: {
        scopeId: id,
        role: {
          in: [
            AccountRole.SHEEPFOLD_ADMIN,
            AccountRole.SHEEPFOLD_MANAGER,
            AccountRole.VETERINARIAN,
          ],
        },
      },
      include: {
        account: {
          select: { id: true, username: true, name: true, firstNames: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
    return grants.map((grant) => ({
      id: grant.id,
      accountId: grant.account.id,
      username: grant.account.username,
      name: grant.account.name,
      firstNames: grant.account.firstNames,
      role: grant.role,
      createdAt: grant.createdAt.toISOString(),
    }));
  }

  async findRoleCandidates(
    id: string,
    search: string,
    actorAccountId: string | null,
  ) {
    if (!actorAccountId) {
      throw new ForbiddenException('Un compte actif est requis.');
    }
    await this.requireRoleAssignmentAccess(id, actorAccountId);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length < 2 || normalizedSearch.length > 80) {
      throw new BadRequestException(
        'La recherche doit contenir entre 2 et 80 caractères.',
      );
    }
    return this.prisma.account.findMany({
      where: {
        status: AccountStatus.ACTIVE,
        OR: [
          { username: { contains: normalizedSearch, mode: 'insensitive' } },
          { name: { contains: normalizedSearch, mode: 'insensitive' } },
          { firstNames: { contains: normalizedSearch, mode: 'insensitive' } },
        ],
      },
      select: { id: true, username: true, name: true, firstNames: true },
      orderBy: [{ username: 'asc' }],
      take: 20,
    });
  }

  async update(
    id: string,
    input: UpdateSheepfoldDto,
    accountId: string | null,
  ) {
    if (!accountId) {
      throw new ForbiddenException('Un compte actif est requis.');
    }
    const sheepfold = await this.prisma.sheepfold.findUnique({ where: { id } });
    if (!sheepfold) throw new NotFoundException('Bergerie introuvable.');
    await this.requireSheepfoldEditAccess(id, accountId);
    if (Object.keys(input).length === 0) {
      throw new BadRequestException('Au moins un champ doit être fourni.');
    }
    if (sheepfold.status === SheepfoldStatus.APPROVED) {
      return this.prisma.$transaction(async (tx) => {
        const draft = await tx.sheepfoldDraft.create({
          data: {
            sheepfoldId: id,
            authorAccountId: accountId,
            name: input.name?.trim() ?? sheepfold.name,
            address: input.address?.trim() ?? sheepfold.address,
            status: SheepfoldDraftStatus.PENDING,
          },
        });
        await tx.sheepfoldAudit.create({
          data: {
            sheepfoldId: id,
            draftId: draft.id,
            actorAccountId: accountId,
            action: 'CHANGE_SUBMITTED',
            changes: {
              name: draft.name,
              address: draft.address,
            },
          },
        });
        return draft;
      });
    }
    const data = {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.address !== undefined ? { address: input.address.trim() } : {}),
      ...(sheepfold.status === SheepfoldStatus.REJECTED
        ? {
            status: SheepfoldStatus.PENDING,
            moderatorAccountId: null,
            moderatedAt: null,
            moderationReason: null,
          }
        : {}),
    };
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.sheepfold.update({
        where: { id },
        data,
      });
      await tx.sheepfoldAudit.create({
        data: {
          sheepfoldId: id,
          actorAccountId: accountId,
          action: 'RESUBMITTED',
          changes: {
            ...(input.name !== undefined ? { name: input.name.trim() } : {}),
            ...(input.address !== undefined
              ? { address: input.address.trim() }
              : {}),
          },
        },
      });
      return updated;
    });
  }

  async moderate(
    id: string,
    status: 'APPROVED' | 'REJECTED',
    reason: string,
    accountId: string | null,
  ) {
    if (!accountId) {
      throw new ForbiddenException('Un compte actif est requis.');
    }
    await this.requireAdminLevel(accountId, AccountRole.ADMIN_LEVEL_2);
    const sheepfold = await this.prisma.sheepfold.findUnique({ where: { id } });
    if (!sheepfold) throw new NotFoundException('Bergerie introuvable.');
    if (sheepfold.status !== SheepfoldStatus.PENDING) {
      throw new ConflictException(
        'Seule une fiche en attente peut être modérée.',
      );
    }
    return this.prisma.$transaction(async (tx) => {
      const decidedAt = new Date();
      const decision = await tx.sheepfold.updateMany({
        where: { id, status: SheepfoldStatus.PENDING },
        data: {
          status: SheepfoldStatus[status],
          moderatorAccountId: accountId,
          moderatedAt: decidedAt,
          moderationReason: reason.trim(),
        },
      });
      if (decision.count !== 1) {
        throw new ConflictException(
          'Cette fiche a déjà fait l’objet d’une décision.',
        );
      }
      const updated = await tx.sheepfold.findUniqueOrThrow({ where: { id } });
      await tx.sheepfoldAudit.create({
        data: {
          sheepfoldId: id,
          actorAccountId: accountId,
          action: status,
          reason: reason.trim(),
          changes: { from: sheepfold.status, to: status },
        },
      });
      return updated;
    });
  }

  async moderateDraft(
    sheepfoldId: string,
    draftId: string,
    status: 'APPROVED' | 'REJECTED',
    reason: string,
    accountId: string | null,
  ) {
    if (!accountId) {
      throw new ForbiddenException('Un compte actif est requis.');
    }
    await this.requireAdminLevel(accountId, AccountRole.ADMIN_LEVEL_2);
    const [sheepfold, draft] = await Promise.all([
      this.prisma.sheepfold.findUnique({ where: { id: sheepfoldId } }),
      this.prisma.sheepfoldDraft.findUnique({ where: { id: draftId } }),
    ]);
    if (!sheepfold || !draft || draft.sheepfoldId !== sheepfoldId) {
      throw new NotFoundException('Modification introuvable.');
    }
    if (sheepfold.status !== SheepfoldStatus.APPROVED) {
      throw new ConflictException(
        'Seules les modifications d’une bergerie approuvée peuvent être modérées.',
      );
    }
    if (draft.status !== SheepfoldDraftStatus.PENDING) {
      throw new ConflictException(
        'Cette modification a déjà fait l’objet d’une décision.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const decidedAt = new Date();
      const decision = await tx.sheepfoldDraft.updateMany({
        where: {
          id: draftId,
          sheepfoldId,
          status: SheepfoldDraftStatus.PENDING,
        },
        data: {
          status: SheepfoldDraftStatus[status],
          moderatorAccountId: accountId,
          moderatedAt: decidedAt,
          moderationReason: reason.trim(),
        },
      });
      if (decision.count !== 1) {
        throw new ConflictException(
          'Cette modification a déjà fait l’objet d’une décision.',
        );
      }
      if (status === 'APPROVED') {
        await tx.sheepfold.update({
          where: { id: sheepfoldId },
          data: { name: draft.name, address: draft.address },
        });
      }
      const updated = await tx.sheepfoldDraft.findUniqueOrThrow({
        where: { id: draftId },
      });
      await tx.sheepfoldAudit.create({
        data: {
          sheepfoldId,
          draftId,
          actorAccountId: accountId,
          action: `CHANGE_${status}`,
          reason: reason.trim(),
          changes: {
            from: { name: sheepfold.name, address: sheepfold.address },
            to:
              status === 'APPROVED'
                ? { name: draft.name, address: draft.address }
                : null,
          },
        },
      });
      return updated;
    });
  }

  async assignRole(
    id: string,
    accountId: string,
    role: 'SHEEPFOLD_ADMIN' | 'SHEEPFOLD_MANAGER' | 'VETERINARIAN',
    actorAccountId: string | null,
  ) {
    if (!actorAccountId) {
      throw new ForbiddenException('Un compte actif est requis.');
    }
    await this.requireRoleAssignmentAccess(id, actorAccountId);
    const target = await this.prisma.account.findUnique({
      where: { id: accountId },
    });
    if (!target) throw new NotFoundException('Compte introuvable.');
    if (target.status !== AccountStatus.ACTIVE) {
      throw new BadRequestException(
        'Seul un compte actif peut recevoir un rôle de bergerie.',
      );
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const grant = await tx.accountRoleGrant.create({
          data: {
            accountId,
            role: AccountRole[role],
            scopeId: id,
            assignedByAccountId: actorAccountId,
          },
        });
        await tx.sheepfoldAudit.create({
          data: {
            sheepfoldId: id,
            actorAccountId,
            action: 'ROLE_ASSIGNED',
            changes: { accountId, role },
          },
        });
        return grant;
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Ce rôle est déjà attribué à ce compte.');
      }
      throw error;
    }
  }

  async revokeRole(
    id: string,
    accountId: string,
    role: 'SHEEPFOLD_ADMIN' | 'SHEEPFOLD_MANAGER' | 'VETERINARIAN',
    actorAccountId: string | null,
  ) {
    if (!actorAccountId) {
      throw new ForbiddenException('Un compte actif est requis.');
    }
    await this.requireRoleAssignmentAccess(id, actorAccountId);
    const sheepfold = await this.prisma.sheepfold.findUnique({
      where: { id },
      select: { ownerAccountId: true },
    });
    if (!sheepfold) throw new NotFoundException('Bergerie introuvable.');
    if (sheepfold.ownerAccountId === accountId && role === 'SHEEPFOLD_ADMIN') {
      throw new ConflictException(
        'Le rôle propriétaire principal ne peut pas être retiré.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const removed = await tx.accountRoleGrant.deleteMany({
        where: {
          accountId,
          role: AccountRole[role],
          scopeId: id,
        },
      });
      if (removed.count !== 1) {
        throw new NotFoundException('Rôle de bergerie introuvable.');
      }
      await tx.sheepfoldAudit.create({
        data: {
          sheepfoldId: id,
          actorAccountId,
          action: 'ROLE_REVOKED',
          changes: { accountId, role },
        },
      });
      return { removed: true as const };
    });
  }

  async assignOwner(
    sheepfoldId: string,
    newOwnerAccountId: string,
    reason: string,
    actorAccountId: string | null,
  ) {
    if (!actorAccountId) {
      throw new ForbiddenException('Un compte actif est requis.');
    }
    await this.requireAdminLevel(actorAccountId, AccountRole.ADMIN_LEVEL_1);
    const [sheepfold, target] = await Promise.all([
      this.prisma.sheepfold.findUnique({ where: { id: sheepfoldId } }),
      this.prisma.account.findUnique({ where: { id: newOwnerAccountId } }),
    ]);
    if (!sheepfold) throw new NotFoundException('Bergerie introuvable.');
    if (!target) throw new NotFoundException('Compte introuvable.');
    if (target.status !== AccountStatus.ACTIVE) {
      throw new BadRequestException(
        'Seul un compte actif peut devenir propriétaire principal.',
      );
    }
    if (sheepfold.ownerAccountId === newOwnerAccountId) {
      throw new ConflictException(
        'Ce compte est déjà le propriétaire principal.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.accountRoleGrant.deleteMany({
        where: {
          accountId: sheepfold.ownerAccountId,
          role: AccountRole.SHEEPFOLD_ADMIN,
          scopeId: sheepfoldId,
        },
      });
      const existingOwnerGrant = await tx.accountRoleGrant.findFirst({
        where: {
          accountId: newOwnerAccountId,
          role: AccountRole.SHEEPFOLD_ADMIN,
          scopeId: sheepfoldId,
        },
      });
      if (!existingOwnerGrant) {
        await tx.accountRoleGrant.create({
          data: {
            accountId: newOwnerAccountId,
            role: AccountRole.SHEEPFOLD_ADMIN,
            scopeId: sheepfoldId,
            assignedByAccountId: actorAccountId,
          },
        });
      }
      const updated = await tx.sheepfold.update({
        where: { id: sheepfoldId },
        data: { ownerAccountId: newOwnerAccountId },
      });
      await tx.sheepfoldAudit.create({
        data: {
          sheepfoldId,
          actorAccountId,
          action: 'OWNER_CHANGED',
          reason: reason.trim(),
          changes: {
            ownerAccountId: {
              from: sheepfold.ownerAccountId,
              to: newOwnerAccountId,
            },
          },
        },
      });
      return updated;
    });
  }

  private async requireSheepfoldEditAccess(
    sheepfoldId: string,
    accountId: string,
  ) {
    const sheepfold = await this.prisma.sheepfold.findUnique({
      where: { id: sheepfoldId },
      select: { ownerAccountId: true },
    });
    if (!sheepfold) throw new NotFoundException('Bergerie introuvable.');
    if (sheepfold.ownerAccountId === accountId) return;
    if (
      await this.permissions.hasPermission(
        accountId,
        'SHEEPFOLD_UPDATE',
        sheepfoldId,
      )
    ) {
      return;
    }
    throw new ForbiddenException('Habilitation insuffisante.');
  }

  private async requireRoleAssignmentAccess(
    sheepfoldId: string,
    accountId: string,
  ) {
    const sheepfold = await this.prisma.sheepfold.findUnique({
      where: { id: sheepfoldId },
      select: { ownerAccountId: true },
    });
    if (!sheepfold) throw new NotFoundException('Bergerie introuvable.');
    if (sheepfold.ownerAccountId === accountId) return;
    if (
      await this.permissions.hasPermission(
        accountId,
        'SHEEPFOLD_MEMBER_MANAGE',
        sheepfoldId,
      )
    ) {
      return;
    }
    throw new ForbiddenException('Habilitation insuffisante.');
  }

  private async requireAdminLevel(accountId: string, minimum: AccountRole) {
    void minimum;
    if (
      !(await this.permissions.hasPermission(accountId, 'SHEEPFOLD_MODERATE'))
    ) {
      throw new ForbiddenException('Habilitation insuffisante.');
    }
  }

  private normalizeDuplicateValue(value: string): string {
    return value
      .normalize('NFKC')
      .trim()
      .replace(/\s+/g, ' ')
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase();
  }

  private sharesTrigram(left: string, right: string): boolean {
    if (left.length < 3 || right.length < 3) return false;
    const trigrams = new Set(
      Array.from({ length: left.length - 2 }, (_, index) =>
        left.slice(index, index + 3),
      ),
    );
    return Array.from({ length: right.length - 2 }, (_, index) =>
      right.slice(index, index + 3),
    ).some((trigram) => trigrams.has(trigram));
  }
}
