import {
  AnimalAncestorRecord,
  AnimalPhotoRecord,
  AnimalInput,
  AnimalRecord,
  AnimalTransferRecord,
} from '@ladoumtek/shared';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Animal,
  AnimalPhotoStatus,
  Prisma,
  SheepfoldStatus,
} from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import sharp, { type Metadata } from 'sharp';
import { isUUID } from 'class-validator';
import { PermissionService } from '../auth/permission.service';

type AnimalWithSheepfold = Animal & {
  sheepfold?: { status: SheepfoldStatus; ownerAccountId: string } | null;
};

@Injectable()
export class AnimalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionService,
  ) {}

  async findAll(accountId: string | null): Promise<AnimalRecord[]> {
    if (!accountId) {
      throw new ForbiddenException('Un compte actif est requis.');
    }
    const globalAdmin = await this.permissions.hasPermission(
      accountId,
      'animals.manage',
    );
    const canView = await this.permissions.hasPermission(
      accountId,
      'ANIMAL_VIEW',
    );
    if (!canView) {
      throw new ForbiddenException(
        'Habilitation insuffisante pour voir les moutons.',
      );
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
    const animals = await this.prisma.animal.findMany({
      include: { sheepfold: true },
      where: globalAdmin
        ? undefined
        : {
            OR: [
              { sheepfold: { status: SheepfoldStatus.APPROVED } },
              ...(scopedIds.length > 0
                ? [{ sheepfoldId: { in: scopedIds } }]
                : []),
            ],
          },
      orderBy: { earTag: 'asc' },
    });
    return Promise.all(
      animals.map((animal) => this.toRecordWithPedigree(animal, accountId)),
    );
  }

  async findOne(id: string, accountId: string | null): Promise<AnimalRecord> {
    if (!accountId) {
      throw new ForbiddenException('Un compte actif est requis.');
    }
    const animal = await this.prisma.animal.findUnique({
      where: { id },
      include: { sheepfold: true },
    });
    if (!animal || !(await this.canReadAnimal(animal, accountId))) {
      throw new NotFoundException('Animal not found.');
    }
    return this.toRecordWithPedigree(animal, accountId);
  }

  async listTransfers(
    animalId: string,
    accountId: string,
  ): Promise<AnimalTransferRecord[]> {
    const animal = await this.prisma.animal.findUnique({
      where: { id: animalId },
      include: { sheepfold: true },
    });
    if (!animal || !(await this.canReadAnimal(animal, accountId))) {
      throw new NotFoundException('Animal not found.');
    }
    const transfers = await this.prisma.animalTransfer.findMany({
      where: { animalId },
      include: {
        fromSheepfold: { select: { id: true, name: true } },
        toSheepfold: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return transfers.map((transfer) => ({
      id: transfer.id,
      fromSheepfoldId: transfer.fromSheepfoldId,
      fromSheepfoldName: transfer.fromSheepfold?.name ?? null,
      toSheepfoldId: transfer.toSheepfoldId,
      toSheepfoldName: transfer.toSheepfold.name,
      performedByAccountId: transfer.performedById,
      createdAt: transfer.createdAt.toISOString(),
    }));
  }

  async create(
    input: AnimalInput,
    ownerAccountId: string | null,
  ): Promise<AnimalRecord> {
    if (!ownerAccountId) {
      throw new ForbiddenException('Un compte actif est requis.');
    }
    await this.requireAnimalCreateAccess(input.sheepfoldId, ownerAccountId);
    await this.validatePedigree(null, input, ownerAccountId);
    try {
      const animal = await this.prisma.animal.create({
        data: {
          earTag: input.earTag.trim(),
          name: this.normalizeName(input.name),
          sex: input.sex,
          birthDate: this.parseBirthDate(input.birthDate),
          ownerAccountId,
          ...(input.sheepfoldId !== undefined
            ? { sheepfoldId: input.sheepfoldId }
            : {}),
          ...(input.fatherId !== undefined ? { fatherId: input.fatherId } : {}),
          ...(input.motherId !== undefined ? { motherId: input.motherId } : {}),
        },
      });
      return this.toRecordWithPedigree(animal, ownerAccountId);
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async update(
    id: string,
    input: Partial<Omit<AnimalInput, 'sheepfoldId'>>,
    accountId: string,
  ): Promise<AnimalRecord> {
    if (!accountId) {
      throw new ForbiddenException('Un compte actif est requis.');
    }
    const updatableFields = [
      'earTag',
      'name',
      'sex',
      'birthDate',
      'fatherId',
      'motherId',
    ] as const;
    if (!updatableFields.some((field) => input[field] !== undefined)) {
      throw new BadRequestException('At least one field must be provided.');
    }

    const data: Prisma.AnimalUpdateInput = {};
    if (input.earTag !== undefined) {
      data.earTag = input.earTag.trim();
    }
    if (input.name !== undefined) {
      data.name = this.normalizeName(input.name);
    }
    if (input.sex !== undefined) {
      data.sex = input.sex;
    }
    if (input.birthDate !== undefined) {
      data.birthDate = this.parseBirthDate(input.birthDate);
    }
    if (input.fatherId !== undefined)
      data.father = input.fatherId
        ? { connect: { id: input.fatherId } }
        : { disconnect: true };
    if (input.motherId !== undefined)
      data.mother = input.motherId
        ? { connect: { id: input.motherId } }
        : { disconnect: true };
    await this.requireAnimalEditAccess(id, accountId);
    await this.validatePedigree(id, input, accountId);

    try {
      const animal = await this.prisma.animal.update({ where: { id }, data });
      await this.prisma.animalAudit.create({
        data: {
          animalId: id,
          accountId,
          action: 'UPDATE',
          changes: input as Prisma.InputJsonValue,
        },
      });
      return this.toRecordWithPedigree(animal, accountId);
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async transfer(animalId: string, toSheepfoldId: string, accountId: string) {
    if (!accountId) {
      throw new ForbiddenException('Un compte actif est requis.');
    }
    if (!toSheepfoldId) {
      throw new BadRequestException('La bergerie de destination est requise.');
    }
    let transferredAnimal: Animal;
    try {
      transferredAnimal = await this.prisma.$transaction(
        async (tx) => {
          const animal = await tx.animal.findUnique({
            where: { id: animalId },
            include: { sheepfold: true },
          });
          if (!animal) throw new NotFoundException('Animal introuvable.');

          if (
            !(await this.permissions.hasPermission(
              accountId,
              'ANIMAL_TRANSFER',
              animal.sheepfoldId ?? undefined,
            ))
          ) {
            throw new ForbiddenException(
              'Habilitation insuffisante pour transférer un animal.',
            );
          }
          const isOwner = animal.sheepfold?.ownerAccountId === accountId;
          const globalTransfer = await this.permissions.hasPermission(
            accountId,
            'animals.manage',
          );
          if (!isOwner && !globalTransfer) {
            throw new ForbiddenException(
              'Seul le propriétaire ou un administrateur niveau 1 peut transférer un animal.',
            );
          }

          if (animal.sheepfoldId === toSheepfoldId) {
            throw new ConflictException(
              'L’animal appartient déjà à cette bergerie.',
            );
          }
          const destination = await tx.sheepfold.findUnique({
            where: { id: toSheepfoldId },
            select: { id: true },
          });
          if (!destination) {
            throw new NotFoundException('Bergerie introuvable.');
          }

          const moved = await tx.animal.updateMany({
            where: { id: animalId, sheepfoldId: animal.sheepfoldId },
            data: { sheepfoldId: toSheepfoldId },
          });
          if (moved.count !== 1) {
            throw new ConflictException(
              'L’appartenance de l’animal a changé; réessayez le transfert.',
            );
          }

          await tx.animalTransfer.create({
            data: {
              animalId,
              fromSheepfoldId: animal.sheepfoldId,
              toSheepfoldId,
              performedById: accountId,
            },
          });
          await tx.animalAudit.create({
            data: {
              animalId,
              accountId,
              action: 'TRANSFER',
              changes: {
                fromSheepfoldId: animal.sheepfoldId,
                toSheepfoldId,
              },
            },
          });
          return tx.animal.findUniqueOrThrow({ where: { id: animalId } });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034'
      ) {
        throw new ConflictException(
          'Les autorisations ou l’appartenance ont changé; réessayez le transfert.',
        );
      }
      throw error;
    }
    return this.toRecordWithPedigree(transferredAnimal, accountId);
  }

  async listPhotos(
    animalId: string,
    accountId: string,
  ): Promise<AnimalPhotoRecord[]> {
    if (
      !(await this.permissions.hasPermission(
        accountId,
        'ANIMAL_PHOTO_VIEW',
        (
          await this.prisma.animal.findUnique({
            where: { id: animalId },
            select: { sheepfoldId: true },
          })
        )?.sheepfoldId ?? undefined,
      ))
    ) {
      throw new ForbiddenException(
        'Habilitation insuffisante pour voir les photos.',
      );
    }
    const animal = await this.prisma.animal.findUnique({
      where: { id: animalId },
      include: { sheepfold: true },
    });
    if (!animal || !(await this.canReadAnimal(animal, accountId))) {
      throw new NotFoundException('Animal not found.');
    }
    const photos = await this.prisma.animalPhoto.findMany({
      where: {
        animalId,
        status: AnimalPhotoStatus.ACTIVE,
      },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
    });
    return photos.map((photo) => this.toPhotoRecord(photo, animal));
  }

  async uploadPhoto(
    animalId: string,
    file: Express.Multer.File,
    accountId: string,
    caption?: string,
    isPrimary = false,
    replacePhotoId?: string,
  ): Promise<AnimalPhotoRecord> {
    await this.requireAnimalEditAccess(animalId, accountId);
    const animal = await this.prisma.animal.findUnique({
      where: { id: animalId },
      select: { sheepfoldId: true },
    });
    const photoPermission = replacePhotoId
      ? 'ANIMAL_PHOTO_REPLACE'
      : 'ANIMAL_PHOTO_CREATE';
    if (
      !(await this.permissions.hasPermission(
        accountId,
        photoPermission,
        animal?.sheepfoldId ?? undefined,
      ))
    ) {
      throw new ForbiddenException(
        'Habilitation insuffisante pour gérer les photos.',
      );
    }
    if (!file) throw new BadRequestException('A photo file is required.');
    if (file.size > 5 * 1024 * 1024) {
      throw new BadRequestException('The photo exceeds 5 MB.');
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      throw new BadRequestException('JPEG, PNG and WebP files are allowed.');
    }
    if (caption !== undefined) {
      if (typeof caption !== 'string') {
        throw new BadRequestException('The caption must be text.');
      }
      if (caption.length > 500) {
        throw new BadRequestException('The caption exceeds 500 characters.');
      }
    }
    if (replacePhotoId !== undefined && !isUUID(replacePhotoId)) {
      throw new BadRequestException('The replacement photo ID must be a UUID.');
    }

    let metadata: Metadata;
    let converted: Buffer;
    try {
      const image = sharp(file.buffer);
      metadata = await image.metadata();
      converted = await image
        .rotate()
        .resize({
          width: 1920,
          height: 1920,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality: 82 })
        .toBuffer();
    } catch {
      throw new BadRequestException('The uploaded file is not a valid image.');
    }
    if (
      !metadata.format ||
      !['jpeg', 'png', 'webp'].includes(metadata.format)
    ) {
      throw new BadRequestException('JPEG, PNG and WebP files are allowed.');
    }

    const photoId = randomUUID();
    const relativePath = path.join('animal-photos', `${photoId}.webp`);
    const absolutePath = this.photoAbsolutePath(relativePath);
    await mkdir(path.dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, converted, { mode: 0o600 });

    try {
      const animal = await this.prisma.animal.findUniqueOrThrow({
        where: { id: animalId },
      });
      const photo = await this.prisma.$transaction(
        async (tx) => {
          const activePhotoCount = await tx.animalPhoto.count({
            where: { animalId, status: AnimalPhotoStatus.ACTIVE },
          });
          if (replacePhotoId) {
            const replacement = await tx.animalPhoto.updateMany({
              where: {
                id: replacePhotoId,
                animalId,
                status: AnimalPhotoStatus.ACTIVE,
              },
              data: {
                status: AnimalPhotoStatus.REPLACED,
                isPrimary: false,
              },
            });
            if (replacement.count !== 1) {
              throw new NotFoundException('Photo to replace not found.');
            }
          } else if (activePhotoCount >= 12) {
            throw new ConflictException(
              'An animal can have at most 12 photos.',
            );
          }
          if (isPrimary) {
            await tx.animalPhoto.updateMany({
              where: {
                animalId,
                status: AnimalPhotoStatus.ACTIVE,
                isPrimary: true,
              },
              data: { isPrimary: false },
            });
          }
          return tx.animalPhoto.create({
            data: {
              id: photoId,
              animalId,
              importerId: accountId,
              status: AnimalPhotoStatus.ACTIVE,
              caption: caption?.trim() || null,
              storagePath: relativePath,
              mimeType: 'image/webp',
              isPrimary,
            },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      return this.toPhotoRecord(photo, animal);
    } catch (error) {
      try {
        await unlink(absolutePath);
      } catch (cleanupError) {
        if (
          !(cleanupError instanceof Error) ||
          !('code' in cleanupError) ||
          cleanupError.code !== 'ENOENT'
        ) {
          throw new AggregateError(
            [error, cleanupError],
            'Photo upload failed and the temporary file could not be removed.',
          );
        }
      }
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034'
      ) {
        throw new ConflictException(
          'The photo album changed concurrently; retry the upload.',
        );
      }
      throw error;
    }
  }

  async updatePhoto(
    animalId: string,
    photoId: string,
    accountId: string,
    caption?: string,
    isPrimary?: boolean,
  ): Promise<AnimalPhotoRecord> {
    const animalScope = await this.prisma.animal.findUnique({
      where: { id: animalId },
      select: { sheepfoldId: true },
    });
    if (
      !(await this.permissions.hasPermission(
        accountId,
        'ANIMAL_PHOTO_REPLACE',
        animalScope?.sheepfoldId ?? undefined,
      ))
    ) {
      throw new ForbiddenException(
        'Habilitation insuffisante pour modifier les photos.',
      );
    }
    await this.requireAnimalEditAccess(animalId, accountId);
    const photo = await this.prisma.animalPhoto.findFirst({
      where: { id: photoId, animalId, status: AnimalPhotoStatus.ACTIVE },
    });
    if (!photo) throw new NotFoundException('Photo not found.');
    if (caption === undefined && isPrimary === undefined) {
      throw new BadRequestException(
        'At least one photo field must be provided.',
      );
    }
    if (caption !== undefined) {
      if (typeof caption !== 'string') {
        throw new BadRequestException('The caption must be text.');
      }
      if (caption.length > 500) {
        throw new BadRequestException('The caption exceeds 500 characters.');
      }
    }
    if (isPrimary !== undefined && typeof isPrimary !== 'boolean') {
      throw new BadRequestException('The primary flag must be a boolean.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (isPrimary === true) {
        await tx.animalPhoto.updateMany({
          where: {
            animalId,
            status: AnimalPhotoStatus.ACTIVE,
            isPrimary: true,
          },
          data: { isPrimary: false },
        });
      }
      return tx.animalPhoto.update({
        where: { id: photoId },
        data: {
          ...(caption !== undefined ? { caption: caption.trim() || null } : {}),
          ...(isPrimary !== undefined ? { isPrimary } : {}),
        },
      });
    });
    const animalRecord = await this.prisma.animal.findUniqueOrThrow({
      where: { id: animalId },
    });
    return this.toPhotoRecord(updated, animalRecord);
  }

  async getPhotoFile(
    animalId: string,
    photoId: string,
    accountId: string,
  ): Promise<{ absolutePath: string; mimeType: string }> {
    const animal = await this.prisma.animal.findUnique({
      where: { id: animalId },
      include: { sheepfold: true },
    });
    if (!animal || !(await this.canReadAnimal(animal, accountId))) {
      throw new NotFoundException('Animal not found.');
    }
    const photo = await this.prisma.animalPhoto.findFirst({
      where: { id: photoId, animalId },
    });
    if (!photo) throw new NotFoundException('Photo not found.');
    if (photo.status === AnimalPhotoStatus.REPLACED) {
      const canViewReplaced = await this.permissions.hasPermission(
        accountId,
        'ANIMAL_PHOTO_VIEW',
        animal.sheepfoldId ?? undefined,
      );
      if (!canViewReplaced) {
        throw new NotFoundException('Photo not found.');
      }
    }
    const absolutePath = this.photoAbsolutePath(photo.storagePath);
    if (!existsSync(absolutePath))
      throw new NotFoundException('Photo file not found.');
    return { absolutePath, mimeType: photo.mimeType };
  }

  private photoDirectory(): string {
    const configured = process.env.ANIMAL_PHOTO_DIR;
    return configured
      ? path.resolve(configured)
      : path.resolve(process.cwd(), 'uploads');
  }

  private photoAbsolutePath(storagePath: string): string {
    return path.resolve(this.photoDirectory(), storagePath);
  }

  private toPhotoRecord(
    photo: {
      id: string;
      animalId: string;
      importerId: string;
      status: AnimalPhotoStatus;
      caption: string | null;
      isPrimary: boolean;
      mimeType: string;
      storagePath: string;
      createdAt: Date;
    },
    animal: { earTag: string },
  ): AnimalPhotoRecord {
    return {
      id: photo.id,
      animalId: photo.animalId,
      earTag: animal.earTag,
      status: photo.status,
      caption: photo.caption,
      isPrimary: photo.isPrimary,
      importerAccountId: photo.importerId,
      mimeType: photo.mimeType,
      storagePath: photo.storagePath,
      url: `/api/animals/${photo.animalId}/photos/${photo.id}/file`,
      createdAt: photo.createdAt.toISOString(),
    };
  }

  private async requireAnimalEditAccess(animalId: string, accountId: string) {
    const animal = await this.prisma.animal.findUnique({
      where: { id: animalId },
      include: { sheepfold: true },
    });
    if (!animal) throw new NotFoundException('Animal introuvable.');
    if (
      await this.permissions.hasPermission(
        accountId,
        'ANIMAL_UPDATE',
        animal.sheepfoldId ?? undefined,
      )
    ) {
      return;
    }
    throw new ForbiddenException(
      'Habilitation insuffisante pour modifier cet animal.',
    );
  }

  private async requireAnimalCreateAccess(
    sheepfoldId: string | null | undefined,
    accountId: string,
  ) {
    if (
      await this.permissions.hasPermission(
        accountId,
        'ANIMAL_CREATE',
        sheepfoldId ?? undefined,
      )
    ) {
      return;
    }
    throw new ForbiddenException(
      'Seuls les administrateurs autorisés ou les gestionnaires scoped peuvent créer un animal.',
    );
  }

  private async canReadAnimal(
    animal: Animal & {
      sheepfold?: { status: SheepfoldStatus } | null;
    },
    accountId: string,
  ): Promise<boolean> {
    if (await this.permissions.hasPermission(accountId, 'animals.view')) {
      return animal.sheepfold?.status === SheepfoldStatus.APPROVED;
    }
    const assignmentCanView = await this.permissions.hasPermission(
      accountId,
      'ANIMAL_VIEW',
      animal.sheepfoldId ?? undefined,
    );
    if (assignmentCanView && animal.sheepfoldId) {
      return true;
    }
    if (assignmentCanView && !animal.sheepfoldId) {
      return true;
    }
    if (
      await this.permissions.hasPermission(
        accountId,
        'ANIMAL_VIEW',
        animal.sheepfoldId ?? undefined,
      )
    ) {
      return true;
    }
    if (await this.permissions.hasPermission(accountId, 'animals.view')) {
      return false;
    }
    return animal.sheepfold?.status === SheepfoldStatus.APPROVED;
  }

  private async validatePedigree(
    animalId: string | null,
    input: Partial<AnimalInput>,
    accountId: string,
  ) {
    const animal = animalId
      ? await this.prisma.animal.findUnique({ where: { id: animalId } })
      : null;
    if (animalId && !animal) {
      throw new NotFoundException('Animal introuvable.');
    }

    const fatherId =
      input.fatherId === undefined ? animal?.fatherId : input.fatherId;
    const motherId =
      input.motherId === undefined ? animal?.motherId : input.motherId;
    const birthDate =
      input.birthDate !== undefined
        ? this.parseBirthDate(input.birthDate)
        : (animal?.birthDate ?? null);

    if (
      (animalId && (fatherId === animalId || motherId === animalId)) ||
      (fatherId && fatherId === motherId)
    ) {
      throw new BadRequestException(
        'Les parents doivent être distincts et différents de l’animal.',
      );
    }

    const parents: Array<{
      id: string;
      sex: Animal['sex'];
      birthDate: Date | null;
      sheepfoldId: string | null;
      sheepfold: { status: SheepfoldStatus } | null;
    }> = [];
    if (fatherId) {
      const father = await this.prisma.animal.findUnique({
        where: { id: fatherId },
        include: { sheepfold: true },
      });
      if (!father) throw new NotFoundException('Père introuvable.');
      if (!(await this.canReadAnimal(father, accountId))) {
        throw new NotFoundException('Père introuvable.');
      }
      if (father.sex !== 'MALE')
        throw new BadRequestException('Le père doit être mâle.');
      if (birthDate && father.birthDate && father.birthDate >= birthDate) {
        throw new BadRequestException(
          'Le père doit être né strictement avant l’enfant.',
        );
      }
      parents.push(father);
    }
    if (motherId) {
      const mother = await this.prisma.animal.findUnique({
        where: { id: motherId },
        include: { sheepfold: true },
      });
      if (!mother) throw new NotFoundException('Mère introuvable.');
      if (!(await this.canReadAnimal(mother, accountId))) {
        throw new NotFoundException('Mère introuvable.');
      }
      if (mother.sex !== 'FEMALE')
        throw new BadRequestException('La mère doit être femelle.');
      if (birthDate && mother.birthDate && mother.birthDate >= birthDate) {
        throw new BadRequestException(
          'La mère doit être née strictement avant l’enfant.',
        );
      }
      parents.push(mother);
    }
    if (parents.length > 0) {
      await this.assertPedigreeDepthAndNoCycle(
        animalId,
        parents.map((parent) => parent.id),
      );
    }
  }

  private async assertPedigreeDepthAndNoCycle(
    animalId: string | null,
    parentIds: string[],
  ): Promise<void> {
    const visited = new Set<string>();
    let frontier = parentIds;
    let generation = 1;
    while (frontier.length > 0) {
      if (animalId && frontier.includes(animalId)) {
        throw new BadRequestException(
          'Cette filiation créerait un cycle généalogique.',
        );
      }
      if (generation > 3) {
        throw new BadRequestException(
          'La généalogie ne peut pas dépasser trois générations d’ancêtres.',
        );
      }
      const current = frontier.filter((id) => !visited.has(id));
      if (current.length === 0) return;
      current.forEach((id) => visited.add(id));
      const ancestors = await this.prisma.animal.findMany({
        where: { id: { in: current } },
        select: { fatherId: true, motherId: true },
      });
      frontier = ancestors.flatMap((ancestor) =>
        [ancestor.fatherId, ancestor.motherId].filter(
          (id): id is string => id !== null,
        ),
      );
      generation += 1;
    }
  }

  private normalizeName(name: string | null | undefined): string | null {
    return name?.trim() || null;
  }

  private parseBirthDate(value: string | null | undefined): Date | null {
    return value ? new Date(`${value}T00:00:00.000Z`) : null;
  }

  private toRecord(animal: Animal): AnimalRecord {
    return {
      id: animal.id,
      earTag: animal.earTag,
      name: animal.name,
      sex: animal.sex,
      birthDate: animal.birthDate?.toISOString().slice(0, 10) ?? null,
      createdAt: animal.createdAt.toISOString(),
      updatedAt: animal.updatedAt.toISOString(),
      sheepfoldId: animal.sheepfoldId,
      fatherId: animal.fatherId,
      motherId: animal.motherId,
      pedigree: [],
    };
  }

  private async toRecordWithPedigree(
    animal: AnimalWithSheepfold,
    accountId: string,
  ): Promise<AnimalRecord> {
    const sheepfoldOwnerAccountId =
      animal.sheepfold?.ownerAccountId ??
      (animal.sheepfoldId
        ? (
            await this.prisma.sheepfold.findUnique({
              where: { id: animal.sheepfoldId },
              select: { ownerAccountId: true },
            })
          )?.ownerAccountId
        : undefined);
    let frontier: Array<
      Animal & { sheepfold?: { status: SheepfoldStatus } | null }
    > = [animal];
    const pedigree: AnimalAncestorRecord[] = [];

    for (
      let generation = 1;
      generation <= 3 && frontier.length > 0;
      generation++
    ) {
      const parentIds = [
        ...new Set(
          frontier.flatMap((child) =>
            [child.fatherId, child.motherId].filter(
              (id): id is string => id !== null,
            ),
          ),
        ),
      ];
      if (parentIds.length === 0) break;
      const parents = await this.prisma.animal.findMany({
        where: { id: { in: parentIds } },
        include: { sheepfold: true },
      });
      const parentsById = new Map(parents.map((parent) => [parent.id, parent]));
      const nextFrontier: typeof frontier = [];

      for (const child of frontier) {
        for (const [relationship, parentId] of [
          ['FATHER', child.fatherId],
          ['MOTHER', child.motherId],
        ] as const) {
          if (!parentId) continue;
          const parent = parentsById.get(parentId);
          if (!parent || !(await this.canReadAnimal(parent, accountId)))
            continue;
          pedigree.push({
            id: parent.id,
            earTag: parent.earTag,
            name: parent.name,
            sex: parent.sex,
            birthDate: parent.birthDate?.toISOString().slice(0, 10) ?? null,
            generation: generation as 1 | 2 | 3,
            relationship,
            childId: child.id,
          });
          nextFrontier.push(parent);
        }
      }
      frontier = nextFrontier;
    }

    const record = this.toRecord(animal);
    const canEdit = await this.permissions.hasPermission(
      accountId,
      'ANIMAL_UPDATE',
      animal.sheepfoldId ?? undefined,
    );
    const canTransfer =
      (await this.permissions.hasPermission(
        accountId,
        'ANIMAL_TRANSFER',
        animal.sheepfoldId ?? undefined,
      )) || sheepfoldOwnerAccountId === accountId;
    const canViewReplacedPhotos = await this.permissions.hasPermission(
      accountId,
      'ANIMAL_PHOTO_VIEW',
      animal.sheepfoldId ?? undefined,
    );
    return {
      ...record,
      fatherId:
        pedigree.find(
          (ancestor) =>
            ancestor.generation === 1 && ancestor.relationship === 'FATHER',
        )?.id ?? null,
      motherId:
        pedigree.find(
          (ancestor) =>
            ancestor.generation === 1 && ancestor.relationship === 'MOTHER',
        )?.id ?? null,
      pedigree,
      permissions: {
        canEdit,
        canTransfer,
        canViewReplacedPhotos,
      },
    };
  }

  private handlePrismaError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        throw new ConflictException(
          'An animal with this ear tag already exists.',
        );
      }
      if (error.code === 'P2025') {
        throw new NotFoundException('Animal not found.');
      }
    }
    throw error;
  }
}
