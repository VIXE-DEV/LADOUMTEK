import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { AnimalsModule } from './animals/animals.module';
import { HealthController } from './health.controller';
import { FeedModule } from './feed/feed.module';
import { SheepfoldsModule } from './sheepfolds/sheepfolds.module';

@Module({
  imports: [AuthModule, AnimalsModule, FeedModule, SheepfoldsModule],
  controllers: [HealthController],
})
export class AppModule {}
