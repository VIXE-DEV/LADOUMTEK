import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class TransferAnimalDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  toSheepfoldId!: string;
}
