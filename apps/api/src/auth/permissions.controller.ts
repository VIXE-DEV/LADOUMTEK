import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthenticatedRequest } from './auth.types';
import { PermissionsGuard } from './permissions.guard';
import { PermissionService } from './permission.service';
import { RequirePermission } from './require-permission.decorator';
import { SessionGuard } from './session.guard';
import { UpdatePermissionDto } from './dto/update-permission.dto';
import { AssignPermissionProfileDto } from './dto/assign-permission-profile.dto';
import { RevokePermissionProfileDto } from './dto/revoke-permission-profile.dto';

@ApiTags('permissions')
@ApiBearerAuth()
@UseGuards(SessionGuard, PermissionsGuard)
@RequirePermission('administration.manage')
@Controller('admin/permissions')
export class PermissionsController {
  constructor(private readonly permissions: PermissionService) {}

  @Get()
  matrix(@Req() request: AuthenticatedRequest) {
    return this.permissions.getMatrixForActor(request.authSession!.accountId!);
  }

  @Get('history')
  history(@Req() request: AuthenticatedRequest) {
    return this.permissions.getHistoryForActor(request.authSession!.accountId!);
  }

  @Get('me')
  async me(@Req() request: AuthenticatedRequest) {
    return this.permissions.calculateAccountPermissions(
      request.authSession!.accountId!,
    );
  }

  @Patch()
  update(
    @Body() input: UpdatePermissionDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.permissions.updatePermission(
      request.authSession!.accountId!,
      input.profileCode,
      input.permissionCode,
      input.granted,
      input.reason,
      input.confirmed,
    );
  }

  @Post('accounts/:accountId/profiles')
  assignProfile(
    @Req() request: AuthenticatedRequest,
    @Param('accountId') accountId: string,
    @Body() input: AssignPermissionProfileDto,
  ) {
    return this.permissions.assignProfile(
      request.authSession!.accountId!,
      accountId,
      input.profileCode,
      input.scope,
      input.scopeId,
      input.reason,
      input.confirmed,
    );
  }

  @Delete('accounts/:accountId/profiles')
  revokeProfile(
    @Req() request: AuthenticatedRequest,
    @Param('accountId') accountId: string,
    @Body() input: RevokePermissionProfileDto,
  ) {
    return this.permissions.revokeProfile(
      request.authSession!.accountId!,
      accountId,
      input.profileCode,
      input.scope,
      input.scopeId,
      input.reason,
      input.confirmed,
    );
  }
}
