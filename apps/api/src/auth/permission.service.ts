import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface CalculatedPermission {
  code: string;
  scope: string;
  moduleCode: string;
}

@Injectable()
export class PermissionService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly hierarchy: Record<string, number> = {
    USER_GENERIC: 0,
    VETERINARIAN: 0,
    SHEEPFOLD_MANAGER: 1,
    SHEEPFOLD_ADMIN: 2,
    ADMIN_LEVEL_1: 3,
    ADMIN_LEVEL_2: 4,
    ADMIN_LEVEL_3: 5,
    ADMIN_TECHNICAL: 6,
  };

  private async getActorProfileCodes(actorAccountId: string) {
    const actor = await this.prisma.account.findUnique({
      where: { id: actorAccountId },
      include: {
        permissionProfiles: {
          where: { active: true },
          include: { profile: true },
        },
      },
    });
    if (!actor || actor.status !== 'ACTIVE') {
      throw new ForbiddenException('Compte acteur inactif ou introuvable.');
    }
    return {
      actor,
      codes: actor.permissionProfiles.map((item) => item.profile.code),
    };
  }

  private assertMatrixActor(codes: string[]) {
    if (
      !codes.includes('ADMIN_TECHNICAL') &&
      !codes.includes('ADMIN_LEVEL_3')
    ) {
      throw new ForbiddenException('Modification de matrice non autorisée.');
    }
  }

  private assertNoIndirectElevation(
    actorCodes: string[],
    targetProfileCode: string,
  ) {
    const actorMax = Math.max(
      ...actorCodes.map((code) => this.hierarchy[code] ?? 0),
    );
    const targetLevel = this.hierarchy[targetProfileCode] ?? 0;
    if (actorCodes.includes('ADMIN_LEVEL_3')) {
      if (targetProfileCode === 'ADMIN_TECHNICAL') {
        throw new ForbiddenException(
          'Un Niveau 3 ne peut pas gérer le profil technique.',
        );
      }
      if (targetLevel > 5) {
        throw new ForbiddenException('Surélévation administrateur interdite.');
      }
    }
    if (!actorCodes.includes('ADMIN_TECHNICAL') && targetLevel > actorMax) {
      throw new ForbiddenException(
        'Attribution d’un profil supérieur interdite.',
      );
    }
  }

  async hasPermission(
    accountId: string | null,
    permissionCode: string,
    scopeId?: string,
  ): Promise<boolean> {
    if (!accountId) return false;
    if (
      !this.prisma.accountPermissionProfile ||
      typeof this.prisma.accountPermissionProfile.findMany !== 'function'
    ) {
      const grants = await this.prisma.accountRoleGrant.findMany({
        where: { accountId },
        select: { role: true, scopeId: true },
      });
      const roleCodes = grants.map((grant) => grant.role);
      if (permissionCode === 'feed.view') return true;
      if (
        roleCodes.some((role) =>
          [
            'ADMIN_TECHNICAL',
            'ADMIN_LEVEL_1',
            'ADMIN_LEVEL_2',
            'ADMIN_LEVEL_3',
          ].includes(role),
        )
      ) {
        return true;
      }
      if (
        permissionCode === 'animals.view' ||
        permissionCode === 'sheepfolds.view' ||
        permissionCode === 'louma.view' ||
        permissionCode === 'louma.view_seller_contact' ||
        permissionCode === 'feed.view'
      ) {
        return true;
      }
      if (
        [
          'animals.manage_owned',
          'sheepfolds.manage_owned',
          'sheepfolds.assign_managers',
        ].includes(permissionCode) &&
        grants.some(
          (grant) =>
            grant.scopeId !== null && (!scopeId || grant.scopeId === scopeId),
        )
      ) {
        return true;
      }
      if (
        permissionCode === 'louma.manage' &&
        roleCodes.some((role) =>
          ['SHEEPFOLD_ADMIN', 'SHEEPFOLD_MANAGER'].includes(role),
        )
      ) {
        return true;
      }
      return false;
    }
    const assignments = await this.prisma.accountPermissionProfile.findMany({
      where: { accountId, active: true, profile: { active: true } },
      include: {
        profile: {
          include: {
            grants: {
              include: { permission: { include: { module: true } } },
              where: { permission: { active: true, module: { active: true } } },
            },
          },
        },
      },
    });
    return assignments.some((assignment) => {
      if (
        scopeId &&
        assignment.scope === 'SHEEPFOLD' &&
        assignment.scopeId !== scopeId
      ) {
        return false;
      }
      if (assignment.scope === 'PERSONAL' && scopeId && scopeId !== accountId) {
        return false;
      }
      return assignment.profile.grants.some(
        (grant) => grant.permission.code === permissionCode,
      );
    });
  }

  async calculateAccountPermissions(accountId: string) {
    const assignments = await this.prisma.accountPermissionProfile.findMany({
      where: { accountId, active: true, profile: { active: true } },
      include: {
        profile: {
          include: {
            grants: {
              include: { permission: { include: { module: true } } },
              where: { permission: { active: true, module: { active: true } } },
            },
          },
        },
      },
    });
    const permissions = new Map<string, CalculatedPermission>();
    for (const assignment of assignments) {
      for (const grant of assignment.profile.grants) {
        permissions.set(grant.permission.code, {
          code: grant.permission.code,
          scope: assignment.scope,
          moduleCode: grant.permission.module.code,
        });
      }
    }
    return [...permissions.values()];
  }

  async getMatrix() {
    const [modules, profiles] = await Promise.all([
      this.prisma.permissionModule.findMany({
        where: { active: true },
        include: {
          permissions: {
            where: { active: true },
            orderBy: { code: 'asc' },
          },
        },
        orderBy: { code: 'asc' },
      }),
      this.prisma.permissionProfile.findMany({
        include: {
          grants: { include: { permission: true } },
        },
        orderBy: { code: 'asc' },
      }),
    ]);
    return { modules, profiles };
  }

  private async assertMatrixReader(actorAccountId: string) {
    const actor = await this.prisma.account.findUnique({
      where: { id: actorAccountId },
      include: {
        permissionProfiles: {
          where: { active: true },
          include: { profile: true },
        },
      },
    });
    const codes =
      actor?.permissionProfiles.map((item) => item.profile.code) ?? [];
    if (
      !codes.includes('ADMIN_TECHNICAL') &&
      !codes.includes('ADMIN_LEVEL_3')
    ) {
      throw new ForbiddenException('Consultation de la matrice non autorisée.');
    }
  }

  async getMatrixForActor(actorAccountId: string) {
    await this.assertMatrixReader(actorAccountId);
    return this.getMatrix();
  }

  async getHistoryForActor(actorAccountId: string) {
    await this.assertMatrixReader(actorAccountId);
    return this.getHistory();
  }

  async updatePermission(
    actorAccountId: string,
    profileCode: string,
    permissionCode: string,
    granted: boolean,
    reason: string,
    confirmed: boolean,
  ) {
    if (!reason.trim()) throw new BadRequestException('Un motif est requis.');
    if (!confirmed)
      throw new BadRequestException('Une confirmation est requise.');

    const { codes: actorCodes } =
      await this.getActorProfileCodes(actorAccountId);
    if (
      !actorCodes.includes('ADMIN_TECHNICAL') &&
      !actorCodes.includes('ADMIN_LEVEL_3')
    ) {
      throw new ForbiddenException('Modification de matrice non autorisée.');
    }
    if (
      actorCodes.includes('ADMIN_LEVEL_3') &&
      profileCode === 'ADMIN_TECHNICAL'
    ) {
      throw new ForbiddenException(
        'Un Niveau 3 ne peut pas modifier le profil technique.',
      );
    }

    const profile = await this.prisma.permissionProfile.findUnique({
      where: { code: profileCode as never },
      include: { grants: { include: { permission: true } } },
    });
    const permission = await this.prisma.permission.findUnique({
      where: { code: permissionCode },
    });
    if (!profile || !permission)
      throw new BadRequestException('Profil ou permission introuvable.');

    const previous = profile.grants.some(
      (grant) => grant.permission.code === permissionCode,
    );
    if (previous === granted) return { changed: false };

    await this.prisma.$transaction(async (tx) => {
      if (granted) {
        await tx.permissionProfileGrant.create({
          data: { profileId: profile.id, permissionId: permission.id },
        });
      } else {
        await tx.permissionProfileGrant.deleteMany({
          where: { profileId: profile.id, permissionId: permission.id },
        });
      }
      await tx.permissionAudit.create({
        data: {
          profileCode,
          permissionCode,
          previousValue: previous,
          newValue: granted,
          actorAccountId,
          reason: reason.trim(),
          confirmed: true,
        },
      });
    });
    return { changed: true, previousValue: previous, newValue: granted };
  }

  getHistory() {
    return this.prisma.permissionAudit.findMany({
      include: {
        actor: {
          select: { id: true, username: true, name: true, firstNames: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async registerCatalogModule(
    code: string,
    name: string,
    permissions: Array<{
      code: string;
      name: string;
      scope?:
        'GLOBAL' | 'PERSONAL' | 'SHEEPFOLD' | 'SUBSCRIPTION' | 'VETERINARY';
    }>,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const module = await tx.permissionModule.upsert({
        where: { code },
        create: { code, name },
        update: { name, active: true },
      });
      for (const item of permissions) {
        await tx.permission.upsert({
          where: { code: item.code },
          create: {
            moduleId: module.id,
            code: item.code,
            name: item.name,
            scope: item.scope ?? 'GLOBAL',
          },
          update: {
            moduleId: module.id,
            name: item.name,
            scope: item.scope ?? 'GLOBAL',
            active: true,
          },
        });
      }
      return module;
    });
  }

  async assignProfile(
    actorAccountId: string,
    targetAccountId: string,
    profileCode: string,
    scope: 'GLOBAL' | 'PERSONAL' | 'SHEEPFOLD' | 'SUBSCRIPTION' | 'VETERINARY',
    scopeId: string | undefined,
    reason: string,
    confirmed: boolean,
  ) {
    if (!confirmed)
      throw new BadRequestException('Une confirmation est requise.');
    if (!reason.trim()) throw new BadRequestException('Un motif est requis.');
    if (actorAccountId === targetAccountId) {
      throw new ForbiddenException('Auto-attribution de profil interdite.');
    }
    const { codes: actorCodes } =
      await this.getActorProfileCodes(actorAccountId);
    this.assertMatrixActor(actorCodes);
    this.assertNoIndirectElevation(actorCodes, profileCode);
    if (scope !== 'GLOBAL' && !scopeId) {
      throw new BadRequestException('Un périmètre est requis pour ce profil.');
    }
    if (scope === 'GLOBAL' && scopeId) {
      throw new BadRequestException(
        'Un périmètre global ne possède pas de scope.',
      );
    }

    const [target, profile] = await Promise.all([
      this.prisma.account.findUnique({
        where: { id: targetAccountId },
        select: { id: true, status: true },
      }),
      this.prisma.permissionProfile.findUnique({
        where: { code: profileCode as never },
        select: { id: true, code: true, active: true, protected: true },
      }),
    ]);
    if (!target) throw new BadRequestException('Compte cible introuvable.');
    if (!profile || !profile.active)
      throw new BadRequestException('Profil désactivé ou introuvable.');

    const existing = await this.prisma.accountPermissionProfile.findFirst({
      where: {
        accountId: targetAccountId,
        profileId: profile.id,
        scope,
        ...(scopeId ? { scopeId } : { scopeId: null }),
      },
    });
    if (existing?.active) return { changed: false };

    await this.prisma.$transaction(async (tx) => {
      if (existing) {
        await tx.accountPermissionProfile.update({
          where: { id: existing.id },
          data: {
            active: true,
            assignedByAccountId: actorAccountId,
          },
        });
      } else {
        await tx.accountPermissionProfile.create({
          data: {
            accountId: targetAccountId,
            profileId: profile.id,
            scope,
            scopeId: scopeId ?? null,
            active: true,
            assignedByAccountId: actorAccountId,
          },
        });
      }
      await tx.permissionAudit.create({
        data: {
          profileCode,
          action: 'PROFILE_ASSIGNED',
          targetAccountId,
          scope,
          previousState: existing
            ? { active: existing.active, scopeId: existing.scopeId ?? null }
            : { active: false, scopeId: null },
          newState: { active: true, scopeId: scopeId ?? null },
          actorAccountId,
          reason: reason.trim(),
          confirmed: true,
        },
      });
    });
    return { changed: true };
  }

  async revokeProfile(
    actorAccountId: string,
    targetAccountId: string,
    profileCode: string,
    scope: 'GLOBAL' | 'PERSONAL' | 'SHEEPFOLD' | 'SUBSCRIPTION' | 'VETERINARY',
    scopeId: string | undefined,
    reason: string,
    confirmed: boolean,
  ) {
    if (!confirmed)
      throw new BadRequestException('Une confirmation est requise.');
    if (!reason.trim()) throw new BadRequestException('Un motif est requis.');
    if (actorAccountId === targetAccountId) {
      throw new ForbiddenException('Auto-révocation interdite.');
    }
    const { codes: actorCodes } =
      await this.getActorProfileCodes(actorAccountId);
    this.assertMatrixActor(actorCodes);
    this.assertNoIndirectElevation(actorCodes, profileCode);
    const profile = await this.prisma.permissionProfile.findUnique({
      where: { code: profileCode as never },
      select: { id: true, protected: true, code: true },
    });
    if (!profile) throw new BadRequestException('Profil introuvable.');
    const existing = await this.prisma.accountPermissionProfile.findFirst({
      where: {
        accountId: targetAccountId,
        profileId: profile.id,
        scope,
        ...(scopeId ? { scopeId } : { scopeId: null }),
      },
    });
    if (!existing?.active) return { changed: false };

    await this.prisma.$transaction(async (tx) => {
      await tx.accountPermissionProfile.update({
        where: { id: existing.id },
        data: { active: false },
      });
      await tx.permissionAudit.create({
        data: {
          profileCode,
          action: 'PROFILE_REVOKED',
          targetAccountId,
          scope,
          previousState: { active: true, scopeId: existing.scopeId },
          newState: { active: false, scopeId: existing.scopeId },
          actorAccountId,
          reason: reason.trim(),
          confirmed: true,
        },
      });
    });
    return { changed: true };
  }
}
