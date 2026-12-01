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
    roles: [AccountRole.ADMIN_LEVEL_1],
    account: {
      id: adminAccountId,
      username: 'admin',
      name: 'Admin',
      firstNames: 'Technique',
      email: 'admin@example.test',
      status: 'ACTIVE',
      breederStatus: 'NON_BREEDER',
      roles: [AccountRole.ADMIN_LEVEL_1],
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
  const managerAccountId = 'c03a7821-b04b-4e8d-a5a2-f07a5e2e8b40';
  const managerSession = {
    id: 'manager-session-id',
    accountId: managerAccountId,
    type: SessionType.SUBSCRIBER,
    client: SessionClient.WEB,
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
    roles: [AccountRole.SHEEPFOLD_MANAGER],
    account: {
      id: managerAccountId,
      username: 'manager',
      name: 'Seydou',
      firstNames: 'Ba',
      email: 'manager@example.test',
      status: 'ACTIVE',
      breederStatus: 'AMATEUR',
      roles: [AccountRole.SHEEPFOLD_MANAGER],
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
      if (token === 'manager-token') {
        return managerSession;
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
      findUniqueOrThrow: jest.fn(),
      create: jest.fn().mockResolvedValue(createdAnimal),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    sheepfold: {
      findUnique: jest.fn().mockResolvedValue({
        id: '2bfca1c8-28dd-4c79-a3ed-94bd4f9d6642',
      }),
    },
    animalTransfer: {
      create: jest.fn(),
    },
    animalAudit: {
      create: jest.fn(),
    },
    publicPost: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    accountRoleGrant: {
      findMany: jest.fn(({ where }: { where: { accountId: string } }) =>
        where.accountId === adminAccountId
          ? [{ role: AccountRole.ADMIN_LEVEL_1, scopeId: null }]
          : where.accountId === '4bf764e7-a3ef-47df-a7be-f0880f3db57f'
            ? [{ role: AccountRole.USER_GENERIC, scopeId: null }]
            : [
                {
                  role: AccountRole.SHEEPFOLD_MANAGER,
                  scopeId: 'my-sheepfold',
                },
              ],
      ),
    },
    accountPermissionProfile: {
      findMany: jest.fn(({ where }: { where: { accountId: string } }) =>
        Promise.resolve(
          where.accountId === adminAccountId
            ? [
                {
                  scope: 'GLOBAL',
                  scopeId: null,
                  profile: {
                    active: true,
                    grants: [
                      { permission: { code: 'ANIMAL_VIEW', active: true } },
                      { permission: { code: 'animals.manage', active: true } },
                      { permission: { code: 'animals.view', active: true } },
                      { permission: { code: 'ANIMAL_VIEW', active: true } },
                      { permission: { code: 'ANIMAL_CREATE', active: true } },
                      { permission: { code: 'ANIMAL_UPDATE', active: true } },
                      {
                        permission: {
                          code: 'animals.manage_owned',
                          active: true,
                        },
                      },
                      { permission: { code: 'ANIMAL_CREATE', active: true } },
                      { permission: { code: 'ANIMAL_TRANSFER', active: true } },
                      {
                        permission: { code: 'ANIMAL_PHOTO_VIEW', active: true },
                      },
                      {
                        permission: {
                          code: 'ANIMAL_PHOTO_CREATE',
                          active: true,
                        },
                      },
                      {
                        permission: {
                          code: 'ANIMAL_PHOTO_REPLACE',
                          active: true,
                        },
                      },
                      { permission: { code: 'SHEEPFOLD_VIEW', active: true } },
                      {
                        permission: { code: 'SHEEPFOLD_UPDATE', active: true },
                      },
                      {
                        permission: {
                          code: 'SHEEPFOLD_MEMBER_MANAGE',
                          active: true,
                        },
                      },
                      {
                        permission: {
                          code: 'SHEEPFOLD_MODERATE',
                          active: true,
                        },
                      },
                      { permission: { code: 'louma.manage', active: true } },
                    ],
                  },
                },
              ]
            : where.accountId === '4bf764e7-a3ef-47df-a7be-f0880f3db57f'
              ? [
                  {
                    scope: 'GLOBAL',
                    scopeId: null,
                    profile: {
                      active: true,
                      grants: [
                        { permission: { code: 'ANIMAL_VIEW', active: true } },
                        {
                          permission: {
                            code: 'ANIMAL_PHOTO_VIEW',
                            active: true,
                          },
                        },
                        {
                          permission: { code: 'SHEEPFOLD_VIEW', active: true },
                        },
                        { permission: { code: 'animals.view', active: true } },
                        { permission: { code: 'louma.view', active: true } },
                        {
                          permission: {
                            code: 'louma.view_seller_contact',
                            active: true,
                          },
                        },
                      ],
                    },
                  },
                ]
              : [
                  {
                    scope: 'SHEEPFOLD',
                    scopeId: 'my-sheepfold',
                    profile: {
                      active: true,
                      grants: [
                        { permission: { code: 'ANIMAL_VIEW', active: true } },
                        { permission: { code: 'ANIMAL_UPDATE', active: true } },
                        {
                          permission: {
                            code: 'animals.manage_owned',
                            active: true,
                          },
                        },
                        {
                          permission: {
                            code: 'ANIMAL_PHOTO_VIEW',
                            active: true,
                          },
                        },
                        {
                          permission: {
                            code: 'ANIMAL_PHOTO_CREATE',
                            active: true,
                          },
                        },
                        {
                          permission: {
                            code: 'ANIMAL_PHOTO_REPLACE',
                            active: true,
                          },
                        },
                        {
                          permission: { code: 'SHEEPFOLD_VIEW', active: true },
                        },
                      ],
                    },
                  },
                ],
        ),
      ),
    },
    $transaction: jest.fn(),
  };
  (prisma.$transaction as jest.Mock).mockImplementation(
    (callback: (tx: typeof prisma) => unknown) => callback(prisma),
  );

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

  beforeEach(() => {
    jest.clearAllMocks();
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

  it('requires a valid account session to read animals', async () => {
    const anonymousList = await fetch(`${baseUrl}/api/animals`);
    const anonymousDetail = await fetch(
      `${baseUrl}/api/animals/${createdAnimal.id}`,
    );
    const anonymousPhotoList = await fetch(
      `${baseUrl}/api/animals/${createdAnimal.id}/photos`,
    );
    const anonymousTransfers = await fetch(
      `${baseUrl}/api/animals/${createdAnimal.id}/transfers`,
    );
    const anonymousSheepfoldList = await fetch(`${baseUrl}/api/sheepfolds`);
    const anonymousSheepfoldDetail = await fetch(
      `${baseUrl}/api/sheepfolds/2bfca1c8-28dd-4c79-a3ed-94bd4f9d6642`,
    );
    const anonymousDrafts = await fetch(
      `${baseUrl}/api/sheepfolds/2bfca1c8-28dd-4c79-a3ed-94bd4f9d6642/drafts`,
    );
    const anonymousRoles = await fetch(
      `${baseUrl}/api/sheepfolds/2bfca1c8-28dd-4c79-a3ed-94bd4f9d6642/roles`,
    );
    const anonymousRoleCandidates = await fetch(
      `${baseUrl}/api/sheepfolds/2bfca1c8-28dd-4c79-a3ed-94bd4f9d6642/role-candidates?search=ab`,
    );
    expect(anonymousList.status).toBe(401);
    expect(anonymousDetail.status).toBe(401);
    expect(anonymousPhotoList.status).toBe(401);
    expect(anonymousTransfers.status).toBe(401);
    expect(anonymousSheepfoldList.status).toBe(401);
    expect(anonymousSheepfoldDetail.status).toBe(401);
    expect(anonymousDrafts.status).toBe(401);
    expect(anonymousRoles.status).toBe(401);
    expect(anonymousRoleCandidates.status).toBe(401);

    const revoked = await fetch(`${baseUrl}/api/animals`, {
      headers: { Authorization: 'Bearer revoked-token' },
    });
    expect(revoked.status).toBe(401);
  });

  it('restricts scoped role reads and account search to owners and administrators', async () => {
    const sheepfoldId = '2bfca1c8-28dd-4c79-a3ed-94bd4f9d6642';
    const roleList = await fetch(
      `${baseUrl}/api/sheepfolds/${sheepfoldId}/roles`,
      { headers: { Authorization: 'Bearer manager-token' } },
    );
    const accountSearch = await fetch(
      `${baseUrl}/api/sheepfolds/${sheepfoldId}/role-candidates?search=ab`,
      { headers: { Authorization: 'Bearer manager-token' } },
    );

    expect(roleList.status).toBe(403);
    expect(accountSearch.status).toBe(403);
  });

  it('filters animal lists by approved and scoped sheepfold access', async () => {
    prisma.animal.findMany.mockResolvedValue([]);

    const response = await fetch(`${baseUrl}/api/animals`, {
      headers: { Authorization: 'Bearer generic-token' },
    });
    expect(response.status).toBe(200);
    expect(prisma.animal.findMany).toHaveBeenCalledWith({
      include: { sheepfold: true },
      where: {
        OR: [{ sheepfold: { status: 'APPROVED' } }],
      },
      orderBy: { earTag: 'asc' },
    });
  });

  it('does not reveal a pending animal in another sheepfold', async () => {
    prisma.animal.findUnique.mockResolvedValue({
      ...createdAnimal,
      sheepfoldId: 'other-sheepfold',
      sheepfold: { status: 'PENDING' },
    });

    const response = await fetch(`${baseUrl}/api/animals/${createdAnimal.id}`, {
      headers: { Authorization: 'Bearer generic-token' },
    });
    expect(response.status).toBe(404);
  });

  it('does not let a scoped manager transfer through PATCH /animals/:id', async () => {
    prisma.animal.findUnique.mockResolvedValue({
      ...createdAnimal,
      sheepfoldId: 'my-sheepfold',
      sheepfold: { status: 'APPROVED' },
    });
    prisma.animal.update.mockResolvedValue({
      ...createdAnimal,
      name: 'Updated',
    });

    const response = await fetch(`${baseUrl}/api/animals/${createdAnimal.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer manager-token',
      },
      body: JSON.stringify({
        name: 'Updated',
        sheepfoldId: '2bfca1c8-28dd-4c79-a3ed-94bd4f9d6642',
      }),
    });

    expect(response.status).toBe(200);
    expect(prisma.animal.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { name: 'Updated' } }),
    );
    expect(prisma.animalTransfer.create).not.toHaveBeenCalled();
  });

  it('protects the transfer route from missing, revoked, and non-owner sessions', async () => {
    const destinationId = '2bfca1c8-28dd-4c79-a3ed-94bd4f9d6642';
    const transfer = (token?: string) =>
      fetch(`${baseUrl}/api/animals/${createdAnimal.id}/transfers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ toSheepfoldId: destinationId }),
      });

    expect((await transfer()).status).toBe(401);
    expect((await transfer('revoked-token')).status).toBe(401);

    prisma.animal.findUnique.mockResolvedValue({
      ...createdAnimal,
      sheepfoldId: 'my-sheepfold',
      sheepfold: { ownerAccountId: 'another-owner' },
    });
    expect((await transfer('manager-token')).status).toBe(403);
    expect(prisma.animal.updateMany).not.toHaveBeenCalled();
    expect(prisma.animalTransfer.create).not.toHaveBeenCalled();
    expect(prisma.animalAudit.create).not.toHaveBeenCalled();
  });

  it('rejects malformed transfer destination identifiers before service access', async () => {
    const response = await fetch(
      `${baseUrl}/api/animals/${createdAnimal.id}/transfers`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer admin-token',
        },
        body: JSON.stringify({ toSheepfoldId: 'not-a-uuid' }),
      },
    );

    expect(response.status).toBe(400);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('conceals missing transfer targets and records an authorized admin transfer', async () => {
    const destinationId = '2bfca1c8-28dd-4c79-a3ed-94bd4f9d6642';
    const url = `${baseUrl}/api/animals/${createdAnimal.id}/transfers`;
    const headers = {
      'Content-Type': 'application/json',
      Authorization: 'Bearer admin-token',
    };
    const body = JSON.stringify({ toSheepfoldId: destinationId });

    prisma.animal.findUnique.mockResolvedValue(null);
    expect(
      (
        await fetch(url, {
          method: 'POST',
          headers,
          body,
        })
      ).status,
    ).toBe(404);
    expect(prisma.animal.updateMany).not.toHaveBeenCalled();

    prisma.animal.findUnique.mockResolvedValue({
      ...createdAnimal,
      sheepfoldId: 'my-sheepfold',
      sheepfold: { ownerAccountId: 'another-owner' },
    });
    prisma.animal.findUniqueOrThrow.mockResolvedValue({
      ...createdAnimal,
      sheepfoldId: destinationId,
    });

    const response = await fetch(url, { method: 'POST', headers, body });

    expect(response.status).toBe(201);
    expect(prisma.animalTransfer.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          fromSheepfoldId: 'my-sheepfold',
          toSheepfoldId: destinationId,
          performedById: adminAccountId,
        }),
      }),
    );
    expect(prisma.animalAudit.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'TRANSFER' }),
      }),
    );
  });

  it('refuses API operations after the dynamic permission is removed', async () => {
    prisma.accountPermissionProfile.findMany = jest.fn().mockResolvedValue([]);
    const response = await fetch(`${baseUrl}/api/animals`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer admin-token',
      },
      body: JSON.stringify({ earTag: 'LDM-DENIED', sex: 'FEMALE' }),
    });
    expect(response.status).toBe(403);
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
