import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export enum PermissionScopeDto {
  GLOBAL = 'GLOBAL',
  PERSONAL = 'PERSONAL',
  SHEEPFOLD = 'SHEEPFOLD',
  SUBSCRIPTION = 'SUBSCRIPTION',
  VETERINARY = 'VETERINARY',
}

export class AssignPermissionProfileDto {
  @IsString()
  @IsNotEmpty()
  profileCode!: string;

  @IsEnum(PermissionScopeDto)
  scope!: PermissionScopeDto;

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
