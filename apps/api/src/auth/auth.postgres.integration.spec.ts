import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import {
  AccountRole,
  BreederStatus,
  SessionClient,
  SessionType,
} from '../generated/prisma/client';
import { AuthService } from './auth.service';
import { EmailService } from './email.service';
import { PasswordHasher } from './password-hasher';
import { PrismaService } from '../prisma/prisma.service';

const databaseUrl = process.env.J2_TEST_DATABASE_URL;
const describeWithDatabase = databaseUrl ? describe : describe.skip;

describeWithDatabase('J2 PostgreSQL auth integration', () => {
  let prisma: PrismaService;
  let authService: AuthService;
  let verificationCode = '';
  const suffix = Date.now().toString(36);
  const adminUsername = `j2testadmin${suffix}`.slice(0, 32);
  const memberUsername = `j2testuser${suffix}`.slice(0, 32);
  const legacyEarTag = `J2-LEGACY-${suffix}`.slice(0, 64);
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousPepper = process.env.AUTH_PEPPER;

  beforeAll(async () => {
    process.env.DATABASE_URL = databaseUrl;
    process.env.AUTH_PEPPER = 'j2-postgres-integration-pepper-32-chars';
    const emailService: EmailService = {
      async sendVerificationCode(_email: string, code: string) {
        verificationCode = code;
      },
    };
    prisma = new PrismaService();
    await prisma.$connect();
    authService = new AuthService(prisma, new PasswordHasher(), emailService);
  }, 120_000);

  afterAll(async () => {
    if (prisma) {
      await prisma.animal.deleteMany({
        where: { earTag: legacyEarTag },
      });
      await prisma.account.deleteMany({
        where: { username: { in: [adminUsername, memberUsername] } },
      });
      await prisma.$disconnect();
    }
    if (previousDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = previousDatabaseUrl;
    }
    if (previousPepper === undefined) {
      delete process.env.AUTH_PEPPER;
    } else {
      process.env.AUTH_PEPPER = previousPepper;
    }
  });

  it('provisions the initial administrator, backfills J2 ownership, and exercises email/session flows', async () => {
    const legacyAnimal = await prisma.animal.create({
      data: { earTag: legacyEarTag, sex: 'FEMALE' },
    });

    const admin = await authService
      .provisionTechnicalAdmin({
        username: adminUsername,
        password: '123456',
        name: 'Test',
        firstNames: 'Admin',
        address: 'Local test',
        phone: '+10000000000',
        email: `${adminUsername}@example.test`,
        professionalSituation: 'Test',
        breederStatus: BreederStatus.NON_BREEDER,
      })
      .catch(async (error: unknown) => {
        if (error instanceof ConflictException) {
          const existing = await prisma.account.findFirst({
            where: {
              roles: {
                some: { role: AccountRole.ADMIN_TECHNICAL, scopeId: null },
              },
            },
            select: { id: true },
          });
          if (existing) return { accountId: existing.id };
        }
        throw error;
      });
    expect(admin.accountId).toBeTruthy();
    expect(
      await prisma.accountRoleGrant.findFirst({
        where: {
          accountId: admin.accountId,
          role: AccountRole.ADMIN_TECHNICAL,
        },
      }),
    ).toBeTruthy();
    await expect(
      prisma.animal.findUniqueOrThrow({ where: { id: legacyAnimal.id } }),
    ).resolves.toMatchObject({ ownerAccountId: admin.accountId });

    await authService.register({
      username: memberUsername,
      password: '654321',
      name: 'Test',
      firstNames: 'Membre',
      address: 'Local test',
      phone: '+10000000001',
      email: `${memberUsername}@example.test`,
      professionalSituation: 'Test',
      breederStatus: BreederStatus.AMATEUR,
    });
    expect(verificationCode).toMatch(/^\d{6}$/);
    await authService.verifyEmail({
      username: memberUsername,
      code: verificationCode,
    });
    const memberSession = await authService.login(
      {
        username: memberUsername,
        password: '654321',
        sessionType: SessionType.GENERIC,
      },
      SessionClient.MOBILE,
    );
    expect(memberSession.session.type).toBe(SessionType.GENERIC);
    await expect(
      authService.loadSession(memberSession.token),
    ).resolves.toMatchObject({
      account: { username: memberUsername },
    });

    const storedSession = await prisma.authSession.findUniqueOrThrow({
      where: {
        tokenHash: createHash('sha256')
          .update(memberSession.token)
          .digest('hex'),
      },
    });
    await authService.revokeSession(storedSession.id);
    await expect(
      authService.loadSession(memberSession.token),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
