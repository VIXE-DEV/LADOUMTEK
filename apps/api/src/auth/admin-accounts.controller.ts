import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AccountRole } from '../generated/prisma/client';
import { AuthService } from './auth.service';
import { AuthenticatedRequest } from './auth.types';
import { AssignRoleDto } from './dto/assign-role.dto';
import { UpdateAccountStatusDto } from './dto/update-account-status.dto';
import { RequireRoles } from './require-roles.decorator';
import { RolesGuard } from './roles.guard';
import { SessionGuard } from './session.guard';

@ApiTags('admin-accounts')
@ApiBearerAuth()
@UseGuards(SessionGuard, RolesGuard)
@RequireRoles(AccountRole.ADMIN_TECHNICAL)
@Controller('admin/accounts')
export class AdminAccountsController {
  constructor(private readonly authService: AuthService) {}

  @Get()
  @ApiOperation({ summary: 'List accounts for technical administrators' })
  list() {
    return this.authService.listAccounts();
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Activate or suspend an account' })
  @ApiNotFoundResponse({ description: 'Account not found' })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateAccountStatusDto,
  ) {
    return this.authService.updateAccountStatus(id, input.status);
  }

  @Post(':id/roles')
  @ApiOperation({ summary: 'Grant an administrative level 1–3 role' })
  @ApiNotFoundResponse({ description: 'Account not found' })
  assignRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: AssignRoleDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.authService.assignAdministrativeRole(
      id,
      input.role,
      request.authSession!.accountId!,
    );
  }

  @Delete(':id/roles')
  @ApiOperation({ summary: 'Revoke an administrative level 1–3 role' })
  revokeRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: AssignRoleDto,
  ) {
    return this.authService.revokeAdministrativeRole(id, input.role);
  }
}
