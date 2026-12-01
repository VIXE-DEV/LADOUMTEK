import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SessionGuard } from '../auth/session.guard';
import { AuthenticatedRequest } from '../auth/auth.types';
import {
  CreateSheepfoldDto,
  UpdateSheepfoldDto,
  ModerateSheepfoldDto,
  AssignSheepfoldRoleDto,
  AssignSheepfoldOwnerDto,
} from './dto/sheepfold.dto';
import { SheepfoldsService } from './sheepfolds.service';
import { PermissionsGuard } from '../auth/permissions.guard';
import { RequirePermission } from '../auth/require-permission.decorator';

@ApiTags('sheepfolds')
@Controller('sheepfolds')
@UseGuards(SessionGuard)
export class SheepfoldsController {
  constructor(private readonly service: SheepfoldsService) {}

  @Post()
  @UseGuards(PermissionsGuard)
  @RequirePermission('sheepfolds.manage_owned')
  create(
    @Body() input: CreateSheepfoldDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.create(input, request.authSession!.accountId!);
  }

  @Get()
  @UseGuards(PermissionsGuard)
  @RequirePermission('sheepfolds.view')
  findAll(@Req() request: AuthenticatedRequest) {
    return this.service.findAll(request.authSession!.accountId!);
  }

  @Get(':id')
  @UseGuards(PermissionsGuard)
  @RequirePermission('sheepfolds.view')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.findOne(id, request.authSession!.accountId!);
  }

  @Get(':id/drafts')
  @UseGuards(PermissionsGuard)
  @RequirePermission('sheepfolds.manage_owned')
  listDrafts(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.listDrafts(id, request.authSession!.accountId!);
  }

  @Get(':id/roles')
  @UseGuards(PermissionsGuard)
  @RequirePermission('sheepfolds.view')
  listRoles(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.listRoles(id, request.authSession!.accountId!);
  }

  @Get(':id/role-candidates')
  @UseGuards(PermissionsGuard)
  @RequirePermission('sheepfolds.assign_managers')
  findRoleCandidates(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('search') search: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.findRoleCandidates(
      id,
      search ?? '',
      request.authSession!.accountId!,
    );
  }

  @Patch(':id')
  @UseGuards(PermissionsGuard)
  @RequirePermission('sheepfolds.manage_owned')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateSheepfoldDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.update(id, input, request.authSession!.accountId!);
  }

  @Patch(':id/moderation')
  @UseGuards(PermissionsGuard)
  @RequirePermission('sheepfolds.manage')
  moderate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: ModerateSheepfoldDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.moderate(
      id,
      input.status,
      input.reason,
      request.authSession!.accountId!,
    );
  }

  @Patch(':id/drafts/:draftId/moderation')
  @UseGuards(PermissionsGuard)
  @RequirePermission('sheepfolds.manage')
  moderateDraft(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() input: ModerateSheepfoldDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.moderateDraft(
      id,
      draftId,
      input.status,
      input.reason,
      request.authSession!.accountId!,
    );
  }

  @Post(':id/roles')
  @UseGuards(PermissionsGuard)
  @RequirePermission('sheepfolds.assign_managers')
  assignRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: AssignSheepfoldRoleDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.assignRole(
      id,
      input.accountId,
      input.role,
      request.authSession!.accountId!,
    );
  }

  @Delete(':id/roles')
  @UseGuards(PermissionsGuard)
  @RequirePermission('sheepfolds.assign_managers')
  revokeRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: AssignSheepfoldRoleDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.revokeRole(
      id,
      input.accountId,
      input.role,
      request.authSession!.accountId!,
    );
  }

  @Patch(':id/owner')
  @UseGuards(PermissionsGuard)
  @RequirePermission('sheepfolds.manage')
  assignOwner(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: AssignSheepfoldOwnerDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.assignOwner(
      id,
      input.accountId,
      input.reason,
      request.authSession!.accountId!,
    );
  }
}
