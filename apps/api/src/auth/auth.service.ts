import {
  AccountProfile,
  RegisterAccountInput,
  SessionInfo,
} from '@ladoumtek/shared';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  createHash,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';
import {
  AccountRole,
  AccountStatus,
  Prisma,
  SessionClient,
  SessionType,
} from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from './email.service';
import { PasswordHasher } from './password-hasher';
import { AuthenticatedSession } from './auth.types';

const EMAIL_CODE_TTL_MS = 10 * 60 * 1000;
const MAX_EMAIL_CODE_ATTEMPTS = 5;
const EMAIL_RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_LOGIN_FAILURES = 5;
const LOGIN_LOCK_MS = 15 * 60 * 1000;
const WEB_IDLE_MS = 10 * 60 * 1000;
const MOBILE_IDLE_MS = 24 * 60 * 60 * 1000;

const ADMIN_ROLES: AccountRole[] = [
  AccountRole.ADMIN_TECHNICAL,
  AccountRole.ADMIN_LEVEL_1,
  AccountRole.ADMIN_LEVEL_2,
  AccountRole.ADMIN_LEVEL_3,
];
const ASSIGNABLE_ADMIN_ROLES: AccountRole[] = [
  AccountRole.ADMIN_LEVEL_1,
  AccountRole.ADMIN_LEVEL_2,
  AccountRole.ADMIN_LEVEL_3,
];

const SHEEPFOLD_ROLES: AccountRole[] = [
  AccountRole.SHEEPFOLD_ADMIN,
  AccountRole.SHEEPFOLD_MANAGER,
  AccountRole.VETERINARIAN,
];

type AccountWithRoles = Prisma.AccountGetPayload<{
  include: { roles: true };
}>;

export interface CreatedSession {
  token: string;
  session: SessionInfo;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordHasher: PasswordHasher,
    private readonly emailService: EmailService,
  ) {}

  private permissionProfileCodeForRole(role: AccountRole): string | null {
    switch (role) {
      case AccountRole.ADMIN_TECHNICAL:
        return 'ADMIN_TECHNICAL';
      case AccountRole.ADMIN_LEVEL_1:
        return 'ADMIN_LEVEL_1';
      case AccountRole.ADMIN_LEVEL_2:
        return 'ADMIN_LEVEL_2';
      case AccountRole.ADMIN_LEVEL_3:
        return 'ADMIN_LEVEL_3';
      case AccountRole.SHEEPFOLD_ADMIN:
        return 'SHEEPFOLD_ADMIN';
      case AccountRole.SHEEPFOLD_MANAGER:
        return 'SHEEPFOLD_MANAGER';
      case AccountRole.VETERINARIAN:
        return 'VETERINARIAN';
      default:
        return 'USER_GENERIC';
    }
  }

  async register(input: RegisterAccountInput): Promise<{ message: string }> {
    const username = this.normalizeUsername(input.username);
    const email = input.email.trim().toLowerCase();
    const passwordHash = await this.passwordHasher.hash(input.password);
    const code = this.createVerificationCode();
    const codeHash = this.passwordHasher.hmac(`email:${username}:${code}`);
    const now = new Date();

    try {
      const account = await this.prisma.account.create({
        data: {
          username,
          passwordHash,
          name: input.name.trim(),
          firstNames: input.firstNames.trim(),
          address: input.address.trim(),
          phone: input.phone.trim(),
          email,
          professionalSituation: input.professionalSituation.trim(),
          breederStatus: input.breederStatus,
          roles: { create: { role: AccountRole.USER_GENERIC } },
          emailVerifications: {
            create: {
              codeHash,
              expiresAt: new Date(now.getTime() + EMAIL_CODE_TTL_MS),
            },
          },
        },
      });

      await this.emailService.sendVerificationCode(account.email, code);
      return {
        message: 'Un code de vérification a été envoyé à votre adresse email.',
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Ce nom d’utilisateur ou cette adresse email est déjà utilisé.',
        );
      }
      throw error;
    }
  }

  async resendVerification(
    usernameInput: string,
  ): Promise<{ message: string }> {
    const username = this.normalizeUsername(usernameInput);
    const account = await this.prisma.account.findUnique({
      where: { username },
      select: {
        id: true,
        email: true,
        status: true,
        emailVerificationLockedUntil: true,
      },
    });

    if (!account || account.status !== AccountStatus.PENDING_EMAIL) {
      throw new NotFoundException(
        'Compte en attente de vérification introuvable.',
      );
    }
    if (
      account.emailVerificationLockedUntil &&
      account.emailVerificationLockedUntil > new Date()
    ) {
      throw new HttpException(
        'Trop de codes incorrects. Réessayez dans 15 minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const latestVerification = await this.prisma.emailVerification.findFirst({
      where: { accountId: account.id },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });
    if (
      latestVerification &&
      Date.now() - latestVerification.createdAt.getTime() <
        EMAIL_RESEND_COOLDOWN_MS
    ) {
      throw new HttpException(
        'Réessayez dans une minute avant de demander un autre code.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const code = this.createVerificationCode();
    const codeHash = this.passwordHasher.hmac(`email:${username}:${code}`);
    await this.prisma.emailVerification.create({
      data: {
        accountId: account.id,
        codeHash,
        expiresAt: new Date(Date.now() + EMAIL_CODE_TTL_MS),
      },
    });
    await this.emailService.sendVerificationCode(account.email, code);
    return { message: 'Un nouveau code de vérification a été envoyé.' };
  }

  async verifyEmail(input: {
    username: string;
    code: string;
  }): Promise<{ message: string }> {
    const username = this.normalizeUsername(input.username);
    const account = await this.prisma.account.findUnique({
      where: { username },
      include: {
        emailVerifications: {
          where: { consumedAt: null, expiresAt: { gt: new Date() } },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });
    const verification = account?.emailVerifications[0];
    if (
      !account ||
      account.status !== AccountStatus.PENDING_EMAIL ||
      (account.emailVerificationLockedUntil !== null &&
        account.emailVerificationLockedUntil > new Date()) ||
      !verification ||
      verification.attempts >= MAX_EMAIL_CODE_ATTEMPTS
    ) {
      if (
        account?.emailVerificationLockedUntil &&
        account.emailVerificationLockedUntil > new Date()
      ) {
        throw new HttpException(
          'Trop de codes incorrects. Réessayez dans 15 minutes.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      throw new BadRequestException('Code de vérification invalide ou expiré.');
    }

    const providedHash = this.passwordHasher.hmac(
      `email:${username}:${input.code}`,
    );
    const expectedHash = Buffer.from(verification.codeHash, 'hex');
    const actualHash = Buffer.from(providedHash, 'hex');
    if (!timingSafeEqual(actualHash, expectedHash)) {
      const attempts = verification.attempts + 1;
      const failedAttempts = account.emailVerificationFailedAttempts + 1;
      const lockedUntil =
        failedAttempts >= MAX_EMAIL_CODE_ATTEMPTS
          ? new Date(Date.now() + LOGIN_LOCK_MS)
          : null;
      await this.prisma.$transaction([
        this.prisma.emailVerification.update({
          where: { id: verification.id },
          data: {
            attempts: { increment: 1 },
            ...(attempts >= MAX_EMAIL_CODE_ATTEMPTS
              ? { consumedAt: new Date() }
              : {}),
          },
        }),
        this.prisma.account.update({
          where: { id: account.id },
          data: {
            emailVerificationFailedAttempts: { increment: 1 },
            ...(lockedUntil
              ? { emailVerificationLockedUntil: lockedUntil }
              : {}),
          },
        }),
      ]);
      throw new BadRequestException('Code de vérification invalide ou expiré.');
    }

    await this.prisma.$transaction([
      this.prisma.account.update({
        where: { id: account.id },
        data: {
          status: AccountStatus.ACTIVE,
          emailVerifiedAt: new Date(),
          emailVerificationFailedAttempts: 0,
          emailVerificationLockedUntil: null,
        },
      }),
      this.prisma.emailVerification.update({
        where: { id: verification.id },
        data: { consumedAt: new Date() },
      }),
    ]);

    return { message: 'Adresse email vérifiée. Vous pouvez vous connecter.' };
  }

  async login(
    input: {
      username: string;
      password: string;
      sessionType: SessionType;
    },
    client: SessionClient,
  ): Promise<CreatedSession> {
    const username = this.normalizeUsername(input.username);
    const subjectHash = this.passwordHasher.hmac(`login:${username}`);
    const attempt = await this.prisma.loginAttempt.findUnique({
      where: { subjectHash },
    });
    if (attempt?.lockedUntil && attempt.lockedUntil > new Date()) {
      throw new HttpException(
        'Trop de tentatives. Réessayez dans 15 minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const account = await this.prisma.account.findUnique({
      where: { username },
      include: { roles: true },
    });
    const passwordValid = account
      ? await this.passwordHasher.verify(input.password, account.passwordHash)
      : await this.passwordHasher.verifyUnknownAccount(input.password);

    if (!account || !passwordValid || account.status !== AccountStatus.ACTIVE) {
      await this.recordLoginFailure(subjectHash);
      throw new UnauthorizedException('Identifiants invalides.');
    }

    const roles = account.roles.map((grant) => grant.role);
    this.assertSessionTypeAllowed(input.sessionType, account.roles);
    await this.prisma.loginAttempt.deleteMany({ where: { subjectHash } });

    const token = randomBytes(32).toString('base64url');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + this.idleTimeout(client));
    const session = await this.prisma.authSession.create({
      data: {
        tokenHash: this.hashToken(token),
        accountId: account.id,
        type: input.sessionType,
        client,
        lastActivityAt: now,
        expiresAt,
      },
    });

    return {
      token,
      session: this.toSessionInfo(
        session.type,
        session.client,
        session.expiresAt,
        account,
        roles,
      ),
    };
  }

  async createGuestSession(client: SessionClient): Promise<CreatedSession> {
    const token = randomBytes(32).toString('base64url');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + this.idleTimeout(client));
    await this.prisma.authSession.create({
      data: {
        tokenHash: this.hashToken(token),
        type: SessionType.GENERIC,
        client,
        lastActivityAt: now,
        expiresAt,
      },
    });
    return {
      token,
      session: {
        type: SessionType.GENERIC,
        client,
        expiresAt: expiresAt.toISOString(),
        account: null,
      },
    };
  }

  async loadSession(token: string): Promise<AuthenticatedSession> {
    const session = await this.prisma.authSession.findUnique({
      where: { tokenHash: this.hashToken(token) },
      include: {
        account: { include: { roles: true } },
      },
    });
    const now = new Date();
    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= now ||
      session.lastActivityAt.getTime() + this.idleTimeout(session.client) <=
        now.getTime()
    ) {
      if (session && !session.revokedAt) {
        await this.prisma.authSession.update({
          where: { id: session.id },
          data: { revokedAt: now },
        });
      }
      throw new UnauthorizedException('Session expirée ou révoquée.');
    }

    if (session.account && session.account.status !== AccountStatus.ACTIVE) {
      await this.prisma.authSession.update({
        where: { id: session.id },
        data: { revokedAt: now },
      });
      throw new UnauthorizedException('Compte indisponible.');
    }

    const roles = session.account?.roles.map((grant) => grant.role) ?? [];
    if (
      (session.account &&
        !this.canUseSessionType(session.type, session.account.roles)) ||
      (!session.account && session.type !== SessionType.GENERIC)
    ) {
      await this.prisma.authSession.update({
        where: { id: session.id },
        data: { revokedAt: now },
      });
      throw new UnauthorizedException(
        'Les habilitations de cette session ont changé.',
      );
    }

    const expiresAt = new Date(
      now.getTime() + this.idleTimeout(session.client),
    );
    await this.prisma.authSession.update({
      where: { id: session.id },
      data: { lastActivityAt: now, expiresAt },
    });

    return {
      id: session.id,
      accountId: session.accountId,
      type: session.type,
      client: session.client,
      expiresAt: expiresAt.toISOString(),
      roles,
      account: session.account
        ? this.toAccountProfile(session.account, roles)
        : null,
    };
  }

  async revokeSession(id: string): Promise<void> {
    await this.prisma.authSession.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async getProfile(accountId: string): Promise<{
    username: string;
    name: string;
    firstNames: string;
    address: string;
    phone: string;
    email: string;
    professionalSituation: string;
    breederStatus: string;
    status: AccountStatus;
  }> {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: {
        username: true,
        name: true,
        firstNames: true,
        address: true,
        phone: true,
        email: true,
        professionalSituation: true,
        breederStatus: true,
        status: true,
      },
    });
    if (!account) {
      throw new NotFoundException('Compte introuvable.');
    }
    return account;
  }

  async listAccounts(): Promise<AccountProfile[]> {
    const accounts = await this.prisma.account.findMany({
      include: { roles: true },
      orderBy: { username: 'asc' },
    });
    return accounts.map((account) =>
      this.toAccountProfile(
        account,
        account.roles.map((grant) => grant.role),
      ),
    );
  }

  async updateAccountStatus(
    id: string,
    status: AccountStatus,
  ): Promise<AccountProfile> {
    if (status === AccountStatus.PENDING_EMAIL) {
      throw new BadRequestException(
        'Le statut PENDING_EMAIL est réservé à l’inscription.',
      );
    }
    const account = await this.prisma.account.findUnique({
      where: { id },
      include: { roles: true },
    });
    if (!account) {
      throw new NotFoundException('Compte introuvable.');
    }
    if (
      status === AccountStatus.SUSPENDED &&
      account.roles.some((grant) => grant.role === AccountRole.ADMIN_TECHNICAL)
    ) {
      throw new ForbiddenException(
        'Le compte administrateur technique ne peut pas être suspendu ici.',
      );
    }

    const updated = await this.prisma.account.update({
      where: { id },
      data: {
        status,
        ...(status === AccountStatus.ACTIVE
          ? { emailVerifiedAt: account.emailVerifiedAt ?? new Date() }
          : {}),
      },
      include: { roles: true },
    });
    if (status === AccountStatus.SUSPENDED) {
      await this.prisma.authSession.updateMany({
        where: { accountId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return this.toAccountProfile(
      updated,
      updated.roles.map((grant) => grant.role),
    );
  }

  async assignAdministrativeRole(
    accountId: string,
    role: AccountRole,
    actorAccountId: string,
  ): Promise<void> {
    if (!ASSIGNABLE_ADMIN_ROLES.includes(role)) {
      throw new BadRequestException(
        'Seuls les niveaux administrateur 1 à 3 peuvent être attribués ici. Les rôles scoped sont différés à J3.',
      );
    }
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { id: true },
    });
    if (!account) {
      throw new NotFoundException('Compte introuvable.');
    }
    try {
      await this.prisma.$transaction(async (transaction) => {
        await transaction.accountRoleGrant.create({
          data: {
            accountId,
            role,
            assignedByAccountId: actorAccountId,
          },
        });
        const profileCode = this.permissionProfileCodeForRole(role);
        if (profileCode) {
          const profile = await transaction.permissionProfile.findUnique({
            where: { code: profileCode as never },
            select: { id: true },
          });
          if (profile) {
            await transaction.accountPermissionProfile.create({
              data: {
                accountId,
                profileId: profile.id,
                scope: 'GLOBAL',
                assignedByAccountId: actorAccountId,
              },
            });
          }
        }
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

  async revokeAdministrativeRole(
    accountId: string,
    role: AccountRole,
  ): Promise<void> {
    if (!ADMIN_ROLES.includes(role) || role === AccountRole.ADMIN_TECHNICAL) {
      throw new BadRequestException(
        'Seuls les niveaux administrateur 1 à 3 peuvent être retirés ici.',
      );
    }
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { id: true },
    });
    if (!account) {
      throw new NotFoundException('Compte introuvable.');
    }
    const result = await this.prisma.accountRoleGrant.deleteMany({
      where: { accountId, role, scopeId: null },
    });
    if (result.count === 0) {
      throw new NotFoundException('Rôle attribué introuvable.');
    }
  }

  async provisionTechnicalAdmin(
    input: RegisterAccountInput,
  ): Promise<{ accountId: string }> {
    const hasTechnicalAdmin = await this.prisma.accountRoleGrant.findFirst({
      where: { role: AccountRole.ADMIN_TECHNICAL, scopeId: null },
    });
    if (hasTechnicalAdmin) {
      throw new ConflictException(
        'Un administrateur technique est déjà provisionné.',
      );
    }

    const username = this.normalizeUsername(input.username);
    const email = input.email.trim().toLowerCase();
    const passwordHash = await this.passwordHasher.hash(input.password);

    try {
      return await this.prisma.$transaction(async (transaction) => {
        const account = await transaction.account.create({
          data: {
            username,
            passwordHash,
            name: input.name.trim(),
            firstNames: input.firstNames.trim(),
            address: input.address.trim(),
            phone: input.phone.trim(),
            email,
            professionalSituation: input.professionalSituation.trim(),
            breederStatus: input.breederStatus,
            status: AccountStatus.ACTIVE,
            emailVerifiedAt: new Date(),
            roles: {
              create: [
                { role: AccountRole.USER_GENERIC },
                { role: AccountRole.ADMIN_TECHNICAL },
              ],
            },
          },
          select: { id: true },
        });
        await transaction.animal.updateMany({
          where: { ownerAccountId: null },
          data: { ownerAccountId: account.id },
        });
        return { accountId: account.id };
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Le nom d’utilisateur, l’adresse email ou le rôle administrateur existe déjà.',
        );
      }
      throw error;
    }
  }

  private async recordLoginFailure(subjectHash: string): Promise<void> {
    await this.prisma.$executeRaw`
      INSERT INTO "login_attempts" ("subject_hash", "failed_attempts", "updated_at")
      VALUES (${subjectHash}, 1, CURRENT_TIMESTAMP)
      ON CONFLICT ("subject_hash") DO UPDATE
      SET "failed_attempts" = "login_attempts"."failed_attempts" + 1,
          "locked_until" = CASE
            WHEN "login_attempts"."failed_attempts" + 1 >= ${MAX_LOGIN_FAILURES}
            THEN CURRENT_TIMESTAMP + (${LOGIN_LOCK_MS} * INTERVAL '1 millisecond')
            ELSE "login_attempts"."locked_until"
          END,
          "updated_at" = CURRENT_TIMESTAMP
    `;
  }

  private assertSessionTypeAllowed(
    type: SessionType,
    grants: { role: AccountRole; scopeId: string | null }[],
  ): void {
    if (!this.canUseSessionType(type, grants)) {
      throw new ForbiddenException(
        'Ce compte ne possède pas le profil demandé.',
      );
    }
  }

  private canUseSessionType(
    type: SessionType,
    grants: { role: AccountRole; scopeId: string | null }[],
  ): boolean {
    if (type === SessionType.GENERIC) {
      return grants.some((grant) => grant.role === AccountRole.USER_GENERIC);
    }
    if (type === SessionType.ADMINISTRATOR) {
      return grants.some(
        (grant) => ADMIN_ROLES.includes(grant.role) && grant.scopeId === null,
      );
    }
    return grants.some(
      (grant) => SHEEPFOLD_ROLES.includes(grant.role) && grant.scopeId !== null,
    );
  }

  private toSessionInfo(
    type: SessionType,
    client: SessionClient,
    expiresAt: Date,
    account: AccountWithRoles,
    roles: AccountRole[],
  ): SessionInfo {
    return {
      type,
      client,
      expiresAt: expiresAt.toISOString(),
      account: this.toAccountProfile(account, roles),
    };
  }

  private toAccountProfile(
    account: AccountWithRoles,
    roles: AccountRole[],
  ): AccountProfile {
    return {
      id: account.id,
      username: account.username,
      name: account.name,
      firstNames: account.firstNames,
      email: account.email,
      status: account.status,
      breederStatus: account.breederStatus,
      roles,
    };
  }

  private normalizeUsername(username: string): string {
    return username.trim().toLowerCase();
  }

  private createVerificationCode(): string {
    return randomInt(100000, 1000000).toString();
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private idleTimeout(client: SessionClient): number {
    return client === SessionClient.WEB ? WEB_IDLE_MS : MOBILE_IDLE_MS;
  }
}
