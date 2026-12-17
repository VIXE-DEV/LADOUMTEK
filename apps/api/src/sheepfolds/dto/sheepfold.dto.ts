import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AccountRole, SheepfoldStatus } from '../../generated/prisma/client';
import {
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateSheepfoldDto {
  @ApiProperty({ maxLength: 160 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  name!: string;

  @ApiProperty({ maxLength: 500 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  address!: string;
}

export class UpdateSheepfoldDto {
  @ApiPropertyOptional({ maxLength: 160 })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  name?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;
}

export class ModerateSheepfoldDto {
  @ApiProperty({ enum: ['APPROVED', 'REJECTED'] })
  @IsEnum(SheepfoldStatus)
  @IsIn([SheepfoldStatus.APPROVED, SheepfoldStatus.REJECTED])
  status!: 'APPROVED' | 'REJECTED';

  @ApiProperty({ maxLength: 500 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class AssignSheepfoldRoleDto {
  @ApiProperty({
    enum: ['SHEEPFOLD_ADMIN', 'SHEEPFOLD_MANAGER', 'VETERINARIAN'],
  })
  @IsEnum(AccountRole)
  @IsIn([
    AccountRole.SHEEPFOLD_ADMIN,
    AccountRole.SHEEPFOLD_MANAGER,
    AccountRole.VETERINARIAN,
  ])
  role!: 'SHEEPFOLD_ADMIN' | 'SHEEPFOLD_MANAGER' | 'VETERINARIAN';

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  accountId!: string;
}

export class AssignSheepfoldOwnerDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  accountId!: string;

  @ApiProperty({ maxLength: 500 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}
