import {
  Body,
  Controller,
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
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AccountRole } from '../generated/prisma/client';
import { AuthenticatedRequest } from '../auth/auth.types';
import { RequireRoles } from '../auth/require-roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SessionGuard } from '../auth/session.guard';
import { CreatePostDto } from './dto/create-post.dto';
import { ModeratePostDto } from './dto/moderate-post.dto';
import { FeedService } from './feed.service';

const CONTENT_MODERATOR_ROLES = [
  AccountRole.ADMIN_TECHNICAL,
  AccountRole.ADMIN_LEVEL_1,
  AccountRole.ADMIN_LEVEL_2,
  AccountRole.ADMIN_LEVEL_3,
];

@ApiTags('feed')
@Controller('feed')
export class FeedController {
  constructor(private readonly feedService: FeedService) {}

  @Get()
  @ApiOperation({ summary: 'List public, moderated content' })
  findPublished() {
    return this.feedService.findPublished();
  }

  @Post('posts')
  @UseGuards(SessionGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Submit text for moderation' })
  @ApiCreatedResponse({ description: 'Content submitted for review' })
  create(@Body() input: CreatePostDto, @Req() request: AuthenticatedRequest) {
    const session = request.authSession!;
    return this.feedService.create(
      session.accountId,
      session.type,
      input.content,
    );
  }

  @Get('moderation/pending')
  @UseGuards(SessionGuard, RolesGuard)
  @RequireRoles(...CONTENT_MODERATOR_ROLES)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List content pending moderation' })
  findPending() {
    return this.feedService.findPending();
  }

  @Patch('moderation/:id')
  @UseGuards(SessionGuard, RolesGuard)
  @RequireRoles(...CONTENT_MODERATOR_ROLES)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Publish or reject pending content' })
  @ApiNotFoundResponse({ description: 'Content not found' })
  moderate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: ModeratePostDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.feedService.moderate(
      id,
      input.status,
      request.authSession!.accountId!,
    );
  }
}
