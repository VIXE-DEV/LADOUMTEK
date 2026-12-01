import type { RegisterAccountInput } from '@ladoumtek/shared';
import {
  IsEmail,
  IsEnum,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { BreederStatus } from '../../generated/prisma/client';

export class RegisterAccountDto implements RegisterAccountInput {
  @IsString()
  @Matches(/^[a-zA-Z0-9._-]{3,32}$/)
  username!: string;

  @IsString()
  @Matches(/^\d{6}$/)
  password!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(160)
  firstNames!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(500)
  address!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(32)
  phone!: string;

  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  professionalSituation!: string;

  @IsEnum(BreederStatus)
  breederStatus!: BreederStatus;
}
