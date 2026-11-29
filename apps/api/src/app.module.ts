import { Module } from '@nestjs/common';
import { AnimalsModule } from './animals/animals.module';
import { HealthController } from './health.controller';

@Module({
  imports: [AnimalsModule],
  controllers: [HealthController],
})
export class AppModule {}
