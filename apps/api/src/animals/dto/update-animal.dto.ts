import { ApiPropertyOptional } from '@nestjs/swagger';
import { AnimalInput, AnimalSex } from '@ladoumtek/shared';
import {
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
  IsUUID,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class UpdateAnimalDto implements Partial<AnimalInput> {
  @ApiPropertyOptional({ maxLength: 64 })
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  earTag?: string;

  @ApiPropertyOptional({ maxLength: 120, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string | null;

  @ApiPropertyOptional({ enum: ['FEMALE', 'MALE'] })
  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(['FEMALE', 'MALE'])
  sex?: AnimalSex;

  @ApiPropertyOptional({ format: 'date', nullable: true })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  birthDate?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  fatherId?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  motherId?: string | null;
}
