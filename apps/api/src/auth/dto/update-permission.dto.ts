import { IsBoolean, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class UpdatePermissionDto {
  @IsString()
  @IsNotEmpty()
  profileCode!: string;

  @IsString()
  @IsNotEmpty()
  permissionCode!: string;

  @IsBoolean()
  granted!: boolean;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @IsBoolean()
  confirmed!: boolean;
}
