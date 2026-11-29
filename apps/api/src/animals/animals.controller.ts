import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AnimalRecord } from '@ladoumtek/shared';
import { AnimalsService } from './animals.service';
import { CreateAnimalDto } from './dto/create-animal.dto';
import { UpdateAnimalDto } from './dto/update-animal.dto';

@ApiTags('animals')
@Controller('animals')
export class AnimalsController {
  constructor(private readonly animalsService: AnimalsService) {}

  @Get()
  @ApiOperation({ summary: 'List registered animals' })
  findAll(): Promise<AnimalRecord[]> {
    return this.animalsService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an animal by ID' })
  @ApiNotFoundResponse({ description: 'Animal not found' })
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<AnimalRecord> {
    return this.animalsService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Register an animal' })
  @ApiCreatedResponse({ description: 'Animal registered' })
  @ApiBadRequestResponse({ description: 'Invalid animal data' })
  @ApiConflictResponse({ description: 'Ear tag already exists' })
  create(@Body() input: CreateAnimalDto): Promise<AnimalRecord> {
    return this.animalsService.create(input);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an animal' })
  @ApiBadRequestResponse({ description: 'Invalid animal data or ID' })
  @ApiConflictResponse({ description: 'Ear tag already exists' })
  @ApiNotFoundResponse({ description: 'Animal not found' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateAnimalDto,
  ): Promise<AnimalRecord> {
    return this.animalsService.update(id, input);
  }
}
