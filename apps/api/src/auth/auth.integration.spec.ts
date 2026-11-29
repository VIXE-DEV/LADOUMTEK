import {
  INestApplication,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AddressInfo } from 'node:net';
import {
  AccountRole,
  SessionClient,
  SessionType,
} from '../generated/prisma/client';
import { AppModule } from '../app.module';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';

describe('Authentication and authorization HTTP integration', () => {
  const adminAccountId = 'e9ce8483-386b-4e31-b10e-24349c4f640a';
  const adminSession = {
    id: 'admin-session-id',
    accountId: adminAccountId,
    type: SessionType.ADMINISTRATOR,
    client: SessionClient.WEB,
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
    roles: [AccountRole.ADMIN_TECHNICAL],
    account: {
      id: adminAccountId,
      username: 'admin',
      name: 'Admin',
      firstNames: 'Technique',
      email: 'admin@example.test',
      status: 'ACTIVE',
      breederStatus: 'NON_BREEDER',
      roles: [AccountRole.ADMIN_TECHNICAL],
    },
  };
  const genericSession = {
    id: 'generic-session-id',
    accountId: '4bf764e7-a3ef-47df-a7be-f0880f3db57f',
    type: SessionType.GENERIC,
    client: SessionClient.MOBILE,
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
    roles: [AccountRole.USER_GENERIC],
    account: {
      id: '4bf764e7-a3ef-47df-a7be-f0880f3db57f',
      username: 'eleveur',
      name: 'Diallo',
      firstNames: 'Aminata',
      email: 'aminata@example.test',
      status: 'ACTIVE',
      breederStatus: 'AMATEUR',
      roles: [AccountRole.USER_GENERIC],
    },
  };
  const createdAnimal = {
    id: 'e0f973bf-f41e-43c6-a2b9-ed4feb57ca3e',
    earTag: 'LDM-900',
    name: null,
    sex: 'FEMALE',
    birthDate: null,
    ownerAccountId: adminAccountId,
    createdAt: new Date('2026-11-30T12:00:00.000Z'),
    updatedAt: new Date('2026-11-30T12:00:00.000Z'),
  };
  const authService = {
    login: jest.fn(
      async (_input: { sessionType: SessionType }, client: SessionClient) => ({
        token:
          client === SessionClient.WEB ? 'web-session-token' : 'mobile-token',
        session: {
          type: SessionType.ADMINISTRATOR,
          client,
          expiresAt: new Date(Date.now() + 60_000).toISOString(),
          account: adminSession.account,
        },
      }),
    ),
    loadSession: jest.fn(async (token: string) => {
      if (token === 'generic-token') {
        return genericSession;
      }
      if (token === 'web-session-token' || token === 'admin-token') {
        return adminSession;
      }
      throw new UnauthorizedException();
    }),
    register: jest.fn(),
    verifyEmail: jest.fn(),
    resendVerification: jest.fn(),
    createGuestSession: jest.fn(),
    revokeSession: jest.fn(),
    getProfile: jest.fn(),
    listAccounts: jest.fn(),
    updateAccountStatus: jest.fn(),
    assignAdministrativeRole: jest.fn(),
    revokeAdministrativeRole: jest.fn(),
  };
  const prisma = {
    animal: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn(),
      create: jest.fn().mockResolvedValue(createdAnimal),
      update: jest.fn(),
    },
    publicPost: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };

  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AuthService)
      .useValue(authService)
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.listen(0, '127.0.0.1');
    const address = app.getHttpServer().address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await app.close();
  });

  it('creates a web cookie session without exposing its token to JavaScript', async () => {
    const response = await fetch(`${baseUrl}/api/auth/sessions/web`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'admin',
        password: '123456',
        sessionType: SessionType.ADMINISTRATOR,
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).not.toHaveProperty('sessionToken');
    expect(response.headers.get('set-cookie')).toMatch(/HttpOnly/i);
    expect(response.headers.get('set-cookie')).toMatch(/SameSite=Lax/i);
  });

  it('returns a mobile bearer token and rejects invalid password shape', async () => {
    const response = await fetch(`${baseUrl}/api/auth/sessions/mobile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'admin',
        password: '123456',
        sessionType: SessionType.ADMINISTRATOR,
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toHaveProperty(
      'sessionToken',
      'mobile-token',
    );
    expect(response.headers.get('set-cookie')).toBeNull();

    const invalid = await fetch(`${baseUrl}/api/auth/sessions/mobile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'admin',
        password: '12',
        sessionType: SessionType.ADMINISTRATOR,
      }),
    });
    expect(invalid.status).toBe(400);
  });

  it('requires an administrator session to create an animal', async () => {
    const anonymous = await fetch(`${baseUrl}/api/animals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ earTag: 'LDM-900', sex: 'FEMALE' }),
    });
    expect(anonymous.status).toBe(401);

    const generic = await fetch(`${baseUrl}/api/animals`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer generic-token',
      },
      body: JSON.stringify({ earTag: 'LDM-900', sex: 'FEMALE' }),
    });
    expect(generic.status).toBe(403);
    expect(prisma.animal.create).not.toHaveBeenCalled();

    const administrator = await fetch(`${baseUrl}/api/animals`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer admin-token',
      },
      body: JSON.stringify({ earTag: 'LDM-900', sex: 'FEMALE' }),
    });
    expect(administrator.status).toBe(201);
    expect(prisma.animal.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ ownerAccountId: adminAccountId }),
      }),
    );
  });

  it('authenticates web sessions from the HttpOnly cookie', async () => {
    const response = await fetch(`${baseUrl}/api/auth/session`, {
      headers: { Cookie: 'ladoumtek_session=web-session-token' },
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      session: { type: SessionType.ADMINISTRATOR },
    });
    expect(authService.loadSession).toHaveBeenCalledWith('web-session-token');
  });
});
