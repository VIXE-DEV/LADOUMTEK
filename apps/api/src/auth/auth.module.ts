import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AdminAccountsController } from './admin-accounts.controller';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { EmailService } from './email.service';
import { PasswordHasher } from './password-hasher';
import { RolesGuard } from './roles.guard';
import { SessionGuard } from './session.guard';

@Module({
  imports: [PrismaModule],
  controllers: [AuthController, AdminAccountsController],
  providers: [
    AuthService,
    EmailService,
    PasswordHasher,
    RolesGuard,
    SessionGuard,
  ],
  exports: [AuthService, RolesGuard, SessionGuard],
})
export class AuthModule {}
