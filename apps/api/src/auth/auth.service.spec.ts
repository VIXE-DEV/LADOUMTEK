import {
  ForbiddenException,
  HttpException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  AccountRole,
  AccountStatus,
  BreederStatus,
  SessionClient,
  SessionType,
} from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from './email.service';
import { AuthService } from './auth.service';
import { PasswordHasher } from './password-hasher';

const ACCOUNT_ID = 'e9ce8483-386b-4e31-b10e-24349c4f640a';
const NOW = new Date('2026-11-30T12:00:00.000Z');

function createAccount(
  status: AccountStatus = AccountStatus.ACTIVE,
  roles: { role: AccountRole; scopeId: string | null }[] = [
    { role: AccountRole.USER_GENERIC, scopeId: null },
  ],
) {
  return {
    id: ACCOUNT_ID,
    username: 'eleveur',
    passwordHash: 'stored-hash',
    name: 'Diallo',
    firstNames: 'Aminata',
    address: 'Dakar',
    phone: '+221700000000',
    email: 'aminata@example.test',
    professionalSituation: 'Éleveuse',
    breederStatus: BreederStatus.AMATEUR,
    status,
    emailVerifiedAt: NOW,
    emailVerificationFailedAttempts: 0,
    emailVerificationLockedUntil: null,
    createdAt: NOW,
    updatedAt: NOW,
    roles: roles.map((grant) => ({ ...grant, id: 'role-id' })),
  };
}

describe('AuthService', () => {
  const previousPepper = process.env.AUTH_PEPPER;
  const prisma = {
    account: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
    emailVerification: {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    loginAttempt: {
      findUnique: jest.fn(),
      deleteMany: jest.fn(),
    },
    authSession: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    accountRoleGrant: {
      findFirst: jest.fn(),
      create: jest.fn(),
      deleteMany: jest.fn(),
    },
    animal: { updateMany: jest.fn() },
    $transaction: jest.fn(),
    $executeRaw: jest.fn(),
  };
  const emailService = {
    sendVerificationCode: jest.fn(),
  } as unknown as EmailService;
  const passwordHasher = new PasswordHasher();
  const authService = new AuthService(
    prisma as unknown as PrismaService,
    passwordHasher,
    emailService,
  );

  beforeAll(() => {
    process.env.AUTH_PEPPER = 'test-pepper-with-at-least-32-characters';
  });

  afterAll(() => {
    if (previousPepper === undefined) {
      delete process.env.AUTH_PEPPER;
    } else {
      process.env.AUTH_PEPPER = previousPepper;
    }
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates a generic account with a pending email verification', async () => {
    prisma.account.create.mockResolvedValue({ email: 'aminata@example.test' });

    const result = await authService.register({
      username: ' Eleveur ',
      password: '012345',
      name: ' Diallo ',
      firstNames: ' Aminata ',
      address: ' Dakar ',
      phone: '+221700000000',
      email: 'Aminata@Example.test',
      professionalSituation: ' Éleveuse ',
      breederStatus: BreederStatus.AMATEUR,
    });

    expect(result.message).toContain('code de vérification');
    expect(prisma.account.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          username: 'eleveur',
          email: 'aminata@example.test',
          roles: { create: { role: AccountRole.USER_GENERIC } },
          emailVerifications: {
            create: expect.objectContaining({
              codeHash: expect.any(String),
              expiresAt: expect.any(Date),
            }),
          },
        }),
      }),
    );
    expect(emailService.sendVerificationCode).toHaveBeenCalledWith(
      'aminata@example.test',
      expect.stringMatching(/^\d{6}$/),
    );
  });

  it('activates the account after a valid one-time email code', async () => {
    const code = '746201';
    const account = createAccount(AccountStatus.PENDING_EMAIL);
    prisma.account.findUnique.mockResolvedValue({
      ...account,
      emailVerifications: [
        {
          id: 'verification-id',
          codeHash: passwordHasher.hmac(`email:eleveur:${code}`),
          attempts: 0,
        },
      ],
    });
    prisma.account.update.mockResolvedValue(account);
    prisma.emailVerification.update.mockResolvedValue({});
    prisma.$transaction.mockImplementation((operations: Promise<unknown>[]) =>
      Promise.all(operations),
    );

    await expect(
      authService.verifyEmail({ username: 'eleveur', code }),
    ).resolves.toEqual({
      message: 'Adresse email vérifiée. Vous pouvez vous connecter.',
    });
    expect(prisma.account.update).toHaveBeenCalledWith({
      where: { id: ACCOUNT_ID },
      data: {
        status: AccountStatus.ACTIVE,
        emailVerifiedAt: expect.any(Date),
        emailVerificationFailedAttempts: 0,
        emailVerificationLockedUntil: null,
      },
    });
    expect(prisma.emailVerification.update).toHaveBeenCalledWith({
      where: { id: 'verification-id' },
      data: { consumedAt: expect.any(Date) },
    });
  });

  it('rejects invalid codes and increments the attempt counter', async () => {
    const account = createAccount(AccountStatus.PENDING_EMAIL);
    prisma.account.findUnique.mockResolvedValue({
      ...account,
      emailVerifications: [
        {
          id: 'verification-id',
          codeHash: passwordHasher.hmac('email:eleveur:111111'),
          attempts: 2,
        },
      ],
    });
    prisma.emailVerification.update.mockResolvedValue({});

    await expect(
      authService.verifyEmail({ username: 'eleveur', code: '222222' }),
    ).rejects.toThrow('Code de vérification invalide ou expiré.');
    expect(prisma.emailVerification.update).toHaveBeenCalledWith({
      where: { id: 'verification-id' },
      data: { attempts: { increment: 1 } },
    });
  });

  it('creates an opaque administrator or generic session only for granted roles', async () => {
    prisma.loginAttempt.findUnique.mockResolvedValue(null);
    prisma.account.findUnique.mockResolvedValue(createAccount());
    prisma.loginAttempt.deleteMany.mockResolvedValue({ count: 0 });
    prisma.authSession.create.mockImplementation(({ data }) =>
      Promise.resolve({
        id: 'session-id',
        type: data.type,
        client: data.client,
        expiresAt: data.expiresAt,
      }),
    );
    jest.spyOn(passwordHasher, 'verify').mockResolvedValue(true);

    await expect(
      authService.login(
        {
          username: 'eleveur',
          password: '012345',
          sessionType: SessionType.GENERIC,
        },
        SessionClient.MOBILE,
      ),
    ).resolves.toMatchObject({
      session: {
        type: SessionType.GENERIC,
        client: SessionClient.MOBILE,
        account: { username: 'eleveur' },
      },
      token: expect.any(String),
    });
    expect(prisma.authSession.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        accountId: ACCOUNT_ID,
        type: SessionType.GENERIC,
        client: SessionClient.MOBILE,
        tokenHash: expect.stringMatching(/^[a-f0-9]{64}$/),
      }),
    });
  });

  it('does not create subscriber sessions without a scoped role', async () => {
    prisma.loginAttempt.findUnique.mockResolvedValue(null);
    prisma.account.findUnique.mockResolvedValue(createAccount());
    jest.spyOn(passwordHasher, 'verify').mockResolvedValue(true);

    await expect(
      authService.login(
        {
          username: 'eleveur',
          password: '012345',
          sessionType: SessionType.SUBSCRIBER,
        },
        SessionClient.WEB,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.authSession.create).not.toHaveBeenCalled();
  });

  it('blocks login attempts while the account identifier is locked', async () => {
    prisma.loginAttempt.findUnique.mockResolvedValue({
      lockedUntil: new Date(Date.now() + 60_000),
    });

    const error = await authService
      .login(
        {
          username: 'eleveur',
          password: '012345',
          sessionType: SessionType.GENERIC,
        },
        SessionClient.WEB,
      )
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getStatus()).toBe(429);
    expect(prisma.account.findUnique).not.toHaveBeenCalled();
  });

  it('revokes an idle web session instead of accepting it', async () => {
    const account = createAccount();
    prisma.authSession.findUnique.mockResolvedValue({
      id: 'session-id',
      tokenHash: 'unused',
      accountId: ACCOUNT_ID,
      type: SessionType.GENERIC,
      client: SessionClient.WEB,
      createdAt: NOW,
      lastActivityAt: new Date(Date.now() - 11 * 60 * 1000),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      revokedAt: null,
      account,
    });
    prisma.authSession.update.mockResolvedValue({});

    await expect(
      authService.loadSession('session-token'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.authSession.update).toHaveBeenCalledWith({
      where: { id: 'session-id' },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('rejects a session that was already revoked', async () => {
    prisma.authSession.findUnique.mockResolvedValue({
      id: 'revoked-session-id',
      tokenHash: 'unused',
      accountId: ACCOUNT_ID,
      type: SessionType.GENERIC,
      client: SessionClient.WEB,
      createdAt: NOW,
      lastActivityAt: NOW,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      revokedAt: NOW,
      account: createAccount(),
    });

    await expect(
      authService.loadSession('revoked-session-token'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.authSession.update).not.toHaveBeenCalled();
  });
});
