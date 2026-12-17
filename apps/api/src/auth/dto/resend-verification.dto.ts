import { IsString } from 'class-validator';

export class ResendVerificationDto {
  @IsString()
  username!: string;
}
