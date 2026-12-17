import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { SheepfoldsController } from './sheepfolds.controller';
import { SheepfoldsService } from './sheepfolds.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [SheepfoldsController],
  providers: [SheepfoldsService],
  exports: [SheepfoldsService],
})
export class SheepfoldsModule {}
