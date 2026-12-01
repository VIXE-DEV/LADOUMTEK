import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AuthModule } from '../auth/auth.module';
import { AuthService } from '../auth/auth.service';
import { RegisterAccountDto } from '../auth/dto/register-account.dto';
import { BreederStatus } from '../generated/prisma/client';

const REQUIRED_ENV = [
  'INITIAL_ADMIN_USERNAME',
  'INITIAL_ADMIN_PASSWORD',
  'INITIAL_ADMIN_NAME',
  'INITIAL_ADMIN_FIRST_NAMES',
  'INITIAL_ADMIN_ADDRESS',
  'INITIAL_ADMIN_PHONE',
  'INITIAL_ADMIN_EMAIL',
  'INITIAL_ADMIN_PROFESSIONAL_SITUATION',
  'INITIAL_ADMIN_BREEDER_STATUS',
] as const;

async function main(): Promise<void> {
  const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}`,
    );
  }

  const input = plainToInstance(RegisterAccountDto, {
    username: process.env.INITIAL_ADMIN_USERNAME,
    password: process.env.INITIAL_ADMIN_PASSWORD,
    name: process.env.INITIAL_ADMIN_NAME,
    firstNames: process.env.INITIAL_ADMIN_FIRST_NAMES,
    address: process.env.INITIAL_ADMIN_ADDRESS,
    phone: process.env.INITIAL_ADMIN_PHONE,
    email: process.env.INITIAL_ADMIN_EMAIL,
    professionalSituation: process.env.INITIAL_ADMIN_PROFESSIONAL_SITUATION,
    breederStatus: process.env.INITIAL_ADMIN_BREEDER_STATUS,
  });
  const errors = await validate(input);
  if (errors.length > 0) {
    throw new Error(
      'Initial administrator details are invalid; check the required values and format.',
    );
  }
  if (!Object.values(BreederStatus).includes(input.breederStatus)) {
    throw new Error('INITIAL_ADMIN_BREEDER_STATUS is invalid.');
  }

  const app = await NestFactory.createApplicationContext(AuthModule, {
    logger: false,
  });
  try {
    const result = await app.get(AuthService).provisionTechnicalAdmin(input);
    console.info(
      `Technical administrator provisioned (account ID ${result.accountId}).`,
    );
  } finally {
    await app.close();
  }
}

void main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : 'Provisioning failed.',
  );
  process.exitCode = 1;
});
