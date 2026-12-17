import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export enum RevokePermissionScopeDto {
  GLOBAL = 'GLOBAL',
  PERSONAL = 'PERSONAL',
  SHEEPFOLD = 'SHEEPFOLD',
  SUBSCRIPTION = 'SUBSCRIPTION',
  VETERINARY = 'VETERINARY',
}

export class RevokePermissionProfileDto {
  @IsString()
  @IsNotEmpty()
  profileCode!: string;

  @IsEnum(RevokePermissionScopeDto)
  scope!: RevokePermissionScopeDto;

  @IsOptional()
  @IsUUID()
  scopeId?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @IsBoolean()
  confirmed!: boolean;
}
