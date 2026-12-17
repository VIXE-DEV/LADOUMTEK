import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AdminAccountsController } from './admin-accounts.controller';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { EmailService } from './email.service';
import { PasswordHasher } from './password-hasher';
import { RolesGuard } from './roles.guard';
import { SessionGuard } from './session.guard';
import { PermissionService } from './permission.service';
import { PermissionsGuard } from './permissions.guard';
import { PermissionsController } from './permissions.controller';

@Module({
  imports: [PrismaModule],
  controllers: [AuthController, AdminAccountsController, PermissionsController],
  providers: [
    AuthService,
    EmailService,
    PasswordHasher,
    RolesGuard,
    SessionGuard,
    PermissionService,
    PermissionsGuard,
  ],
  exports: [
    AuthService,
    RolesGuard,
    SessionGuard,
    PermissionService,
    PermissionsGuard,
  ],
})
export class AuthModule {}
