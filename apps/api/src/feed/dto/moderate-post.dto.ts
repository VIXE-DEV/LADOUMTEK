import { IsEnum } from 'class-validator';
import { PublicPostStatus } from '../../generated/prisma/client';

export class ModeratePostDto {
  @IsEnum(PublicPostStatus)
  status!: PublicPostStatus;
}
