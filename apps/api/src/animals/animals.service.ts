import { AnimalInput, AnimalRecord } from '@ladoumtek/shared';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Animal, Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AnimalsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<AnimalRecord[]> {
    const animals = await this.prisma.animal.findMany({
      orderBy: { earTag: 'asc' },
    });
    return animals.map((animal) => this.toRecord(animal));
  }

  async findOne(id: string): Promise<AnimalRecord> {
    const animal = await this.prisma.animal.findUnique({ where: { id } });
    if (!animal) {
      throw new NotFoundException('Animal not found.');
    }
    return this.toRecord(animal);
  }

  async create(
    input: AnimalInput,
    ownerAccountId: string,
  ): Promise<AnimalRecord> {
    try {
      const animal = await this.prisma.animal.create({
        data: {
          earTag: input.earTag.trim(),
          name: this.normalizeName(input.name),
          sex: input.sex,
          birthDate: this.parseBirthDate(input.birthDate),
          ownerAccountId,
        },
      });
      return this.toRecord(animal);
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async update(id: string, input: Partial<AnimalInput>): Promise<AnimalRecord> {
    if (Object.keys(input).length === 0) {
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

    try {
      const animal = await this.prisma.animal.update({ where: { id }, data });
      return this.toRecord(animal);
    } catch (error) {
      this.handlePrismaError(error);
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
