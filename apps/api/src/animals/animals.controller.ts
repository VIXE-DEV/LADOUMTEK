import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UploadedFile,
  UseInterceptors,
  Res,
  Header,
  UseGuards,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  AnimalPhotoRecord,
  AnimalRecord,
  AnimalTransferRecord,
} from '@ladoumtek/shared';
import { AuthenticatedRequest } from '../auth/auth.types';
import { SessionGuard } from '../auth/session.guard';
import { AnimalsService } from './animals.service';
import {
  UpdateAnimalPhotoDto,
  UploadAnimalPhotoDto,
} from './dto/animal-photo.dto';
import { CreateAnimalDto } from './dto/create-animal.dto';
import { TransferAnimalDto } from './dto/transfer-animal.dto';
import { UpdateAnimalDto } from './dto/update-animal.dto';

@ApiTags('animals')
@Controller('animals')
export class AnimalsController {
  constructor(private readonly animalsService: AnimalsService) {}

  @Get()
  @ApiOperation({ summary: 'List registered animals' })
  @UseGuards(SessionGuard)
  findAll(@Req() request: AuthenticatedRequest): Promise<AnimalRecord[]> {
    return this.animalsService.findAll(request.authSession!.accountId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an animal by ID' })
  @ApiNotFoundResponse({ description: 'Animal not found' })
  @UseGuards(SessionGuard)
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<AnimalRecord> {
    return this.animalsService.findOne(id, request.authSession!.accountId);
  }

  @Post()
  @ApiOperation({ summary: 'Register an animal' })
  @ApiCreatedResponse({ description: 'Animal registered' })
  @ApiBadRequestResponse({ description: 'Invalid animal data' })
  @ApiConflictResponse({ description: 'Ear tag already exists' })
  @UseGuards(SessionGuard)
  create(
    @Body() input: CreateAnimalDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<AnimalRecord> {
    return this.animalsService.create(input, request.authSession!.accountId!);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an animal' })
  @ApiBadRequestResponse({ description: 'Invalid animal data or ID' })
  @ApiConflictResponse({ description: 'Ear tag already exists' })
  @ApiNotFoundResponse({ description: 'Animal not found' })
  @UseGuards(SessionGuard)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateAnimalDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<AnimalRecord> {
    return this.animalsService.update(
      id,
      input,
      request.authSession!.accountId!,
    );
  }

  @Post(':id/transfers')
  @UseGuards(SessionGuard)
  transfer(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: TransferAnimalDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.animalsService.transfer(
      id,
      input.toSheepfoldId,
      request.authSession!.accountId!,
    );
  }

  @Get(':id/transfers')
  @UseGuards(SessionGuard)
  listTransfers(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<AnimalTransferRecord[]> {
    return this.animalsService.listTransfers(
      id,
      request.authSession!.accountId!,
    );
  }

  @Get(':id/photos')
  @UseGuards(SessionGuard)
  listPhotos(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<AnimalPhotoRecord[]> {
    return this.animalsService.listPhotos(id, request.authSession!.accountId!);
  }

  @Post(':id/photos')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }),
  )
  @UseGuards(SessionGuard)
  uploadPhoto(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() input: UploadAnimalPhotoDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<AnimalPhotoRecord> {
    return this.animalsService.uploadPhoto(
      id,
      file,
      request.authSession!.accountId!,
      input.caption ?? undefined,
      input.isPrimary ?? false,
      input.replacePhotoId,
    );
  }

  @Patch(':id/photos/:photoId')
  @UseGuards(SessionGuard)
  updatePhoto(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('photoId', ParseUUIDPipe) photoId: string,
    @Body() input: UpdateAnimalPhotoDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<AnimalPhotoRecord> {
    return this.animalsService.updatePhoto(
      id,
      photoId,
      request.authSession!.accountId!,
      input.caption ?? undefined,
      input.isPrimary,
    );
  }

  @Get(':id/photos/:photoId/file')
  @Header('Cache-Control', 'private, no-store')
  @UseGuards(SessionGuard)
  async getPhotoFile(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('photoId', ParseUUIDPipe) photoId: string,
    @Req() request: AuthenticatedRequest,
    @Res() response: Response,
  ) {
    const file = await this.animalsService.getPhotoFile(
      id,
      photoId,
      request.authSession!.accountId!,
    );
    response.type(file.mimeType);
    return response.sendFile(file.absolutePath);
  }
}
