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

const GLOBAL_ADMIN_ROLES = new Set<AccountRole>([
  AccountRole.ADMIN_LEVEL_1,
  AccountRole.ADMIN_LEVEL_2,
  AccountRole.ADMIN_LEVEL_3,
]);
const SHEEPFOLD_READ_ROLES = new Set<AccountRole>([
  AccountRole.SHEEPFOLD_ADMIN,
  AccountRole.SHEEPFOLD_MANAGER,
  AccountRole.VETERINARIAN,
]);

@Injectable()
export class SheepfoldsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateSheepfoldDto, accountId: string | null) {
    if (!accountId) {
      throw new ForbiddenException('Un compte actif est requis.');
    }
    const [owner, existing, grants] = await Promise.all([
      this.prisma.account.findUnique({
        where: { id: accountId },
        select: { name: true, firstNames: true },
      }),
      this.prisma.sheepfold.findMany({
        include: {
          ownerAccount: { select: { name: true, firstNames: true } },
        },
      }),
      this.prisma.accountRoleGrant.findMany({ where: { accountId } }),
    ]);
    if (this.hasTechnicalAdminRole(grants)) {
      throw new ForbiddenException(
        'Le rôle administrateur technique ne donne pas accès aux données métier.',
      );
    }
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
    const grants = await this.prisma.accountRoleGrant.findMany({
      where: { accountId },
    });
    if (this.hasTechnicalAdminRole(grants)) {
      throw new ForbiddenException(
        'Le rôle administrateur technique ne donne pas accès aux données métier.',
      );
    }
    if (this.hasGlobalAdminRole(grants)) {
      return this.prisma.sheepfold.findMany({
        orderBy: { name: 'asc' },
      });
    }
    const scopedIds = grants
      .filter(
        (grant) =>
          grant.scopeId !== null && SHEEPFOLD_READ_ROLES.has(grant.role),
      )
      .map((grant) => grant.scopeId!);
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
    const grants = await this.prisma.accountRoleGrant.findMany({
      where: { accountId },
    });
    const globalAdmin = this.hasGlobalAdminRole(grants);
    const technicalAdmin = this.hasTechnicalAdminRole(grants);
    const scoped = grants.some(
      (grant) => grant.scopeId === id && SHEEPFOLD_READ_ROLES.has(grant.role),
    );
    const isOwner = sheepfold.ownerAccountId === accountId;
    if (
      technicalAdmin ||
      (sheepfold.status !== SheepfoldStatus.APPROVED &&
        !globalAdmin &&
        !scoped &&
        !isOwner)
    ) {
      throw new NotFoundException('Bergerie introuvable.');
    }
    const canSeeDrafts =
      globalAdmin ||
      isOwner ||
      grants.some(
        (grant) =>
          grant.scopeId === id && grant.role === AccountRole.SHEEPFOLD_ADMIN,
      );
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
    const grants = await this.prisma.accountRoleGrant.findMany({
      where: { accountId },
    });
    const globalAdmin = this.hasGlobalAdminRole(grants);
    const technicalAdmin = this.hasTechnicalAdminRole(grants);
    const scoped = grants.some(
      (grant) => grant.scopeId === id && SHEEPFOLD_READ_ROLES.has(grant.role),
    );
    const isOwner = sheepfold.ownerAccountId === accountId;
    if (
      technicalAdmin ||
      (sheepfold.status !== SheepfoldStatus.APPROVED &&
        !globalAdmin &&
        !scoped &&
        !isOwner)
    ) {
      throw new NotFoundException('Bergerie introuvable.');
    }
    const canSeeDrafts =
      globalAdmin ||
      isOwner ||
      grants.some(
        (grant) =>
          grant.scopeId === id && grant.role === AccountRole.SHEEPFOLD_ADMIN,
      );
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
    const grants = await this.prisma.accountRoleGrant.findMany({
      where: { accountId },
    });
    if (this.hasTechnicalAdminRole(grants)) {
      throw new ForbiddenException(
        'Le rôle administrateur technique ne donne pas accès aux données métier.',
      );
    }
    const sheepfold = await this.prisma.sheepfold.findUnique({
      where: { id: sheepfoldId },
      select: { ownerAccountId: true },
    });
    if (!sheepfold) throw new NotFoundException('Bergerie introuvable.');
    if (sheepfold.ownerAccountId === accountId) return;
    if (this.hasGlobalAdminRole(grants)) return;
    if (
      grants.some(
        (grant) =>
          grant.scopeId === sheepfoldId &&
          grant.role === AccountRole.SHEEPFOLD_ADMIN,
      )
    )
      return;
    throw new ForbiddenException('Habilitation insuffisante.');
  }

  private async requireRoleAssignmentAccess(
    sheepfoldId: string,
    accountId: string,
  ) {
    const grants = await this.prisma.accountRoleGrant.findMany({
      where: { accountId },
    });
    if (this.hasTechnicalAdminRole(grants)) {
      throw new ForbiddenException(
        'Le rôle administrateur technique ne donne pas accès aux données métier.',
      );
    }
    const sheepfold = await this.prisma.sheepfold.findUnique({
      where: { id: sheepfoldId },
      select: { ownerAccountId: true },
    });
    if (!sheepfold) throw new NotFoundException('Bergerie introuvable.');
    if (sheepfold.ownerAccountId === accountId) return;
    if (this.hasGlobalAdminRole(grants)) return;
    throw new ForbiddenException('Habilitation insuffisante.');
  }

  private async requireAdminLevel(accountId: string, minimum: AccountRole) {
    const rank = {
      [AccountRole.ADMIN_LEVEL_1]: 1,
      [AccountRole.ADMIN_LEVEL_2]: 2,
      [AccountRole.ADMIN_LEVEL_3]: 3,
    } as Record<AccountRole, number>;
    const grants = await this.prisma.accountRoleGrant.findMany({
      where: { accountId, scopeId: null },
    });
    if (this.hasTechnicalAdminRole(grants)) {
      throw new ForbiddenException(
        'Le rôle administrateur technique ne donne pas accès aux données métier.',
      );
    }
    const permitted = grants.some(
      (grant) =>
        rank[grant.role] !== undefined && rank[grant.role] >= rank[minimum],
    );
    if (!permitted) throw new ForbiddenException('Habilitation insuffisante.');
  }

  private hasGlobalAdminRole(
    grants: Array<{ role: AccountRole; scopeId: string | null }>,
  ) {
    return grants.some(
      (grant) => grant.scopeId === null && GLOBAL_ADMIN_ROLES.has(grant.role),
    );
  }

  private hasTechnicalAdminRole(
    grants: Array<{ role: AccountRole; scopeId: string | null }>,
  ) {
    return grants.some(
      (grant) =>
        grant.role === AccountRole.ADMIN_TECHNICAL && grant.scopeId === null,
    );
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
