import { IsString, Matches } from 'class-validator';

export class VerifyEmailDto {
  @IsString()
  username!: string;

  @IsString()
  @Matches(/^\d{6}$/)
  code!: string;
}
