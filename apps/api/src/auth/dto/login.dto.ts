import { IsEnum, IsString, Matches } from 'class-validator';
import { SessionType } from '../../generated/prisma/client';

export class LoginDto {
  @IsString()
  username!: string;

  @IsString()
  @Matches(/^\d{6}$/)
  password!: string;

  @IsEnum(SessionType)
  sessionType!: SessionType;
}
