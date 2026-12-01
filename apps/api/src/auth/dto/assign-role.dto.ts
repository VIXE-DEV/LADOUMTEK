import { IsEnum } from 'class-validator';
import { AccountRole } from '../../generated/prisma/client';

export class AssignRoleDto {
  @IsEnum(AccountRole)
  role!: AccountRole;
}
