import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { ServiceUnavailableException } from '@nestjs/common';

const KEY_LENGTH = 32;
const SCRYPT_COST = 1 << 15;
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLELIZATION = 1;
const SCRYPT_MAX_MEMORY = 64 * 1024 * 1024;
const DUMMY_HASH =
  'scrypt$32768$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

export class PasswordHasher {
  async hash(password: string): Promise<string> {
    const salt = randomBytes(16);
    const derivedKey = await this.derive(password, salt);
    return [
      'scrypt',
      SCRYPT_COST,
      SCRYPT_BLOCK_SIZE,
      SCRYPT_PARALLELIZATION,
      salt.toString('base64url'),
      derivedKey.toString('base64url'),
    ].join('$');
  }

  async verify(password: string, encodedHash: string): Promise<boolean> {
    const [algorithm, cost, blockSize, parallelization, saltText, keyText] =
      encodedHash.split('$');
    if (
      algorithm !== 'scrypt' ||
      Number(cost) !== SCRYPT_COST ||
      Number(blockSize) !== SCRYPT_BLOCK_SIZE ||
      Number(parallelization) !== SCRYPT_PARALLELIZATION ||
      !saltText ||
      !keyText
    ) {
      return false;
    }

    const expected = Buffer.from(keyText, 'base64url');
    if (expected.length !== KEY_LENGTH) {
      return false;
    }

    const actual = await this.derive(
      password,
      Buffer.from(saltText, 'base64url'),
    );
    return timingSafeEqual(actual, expected);
  }

  async verifyUnknownAccount(password: string): Promise<void> {
    await this.verify(password, DUMMY_HASH);
  }

  hmac(value: string): string {
    return createHmac('sha256', this.pepper()).update(value).digest('hex');
  }

  private derive(password: string, salt: Buffer): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      scrypt(
        `${password}${this.pepper()}`,
        salt,
        KEY_LENGTH,
        {
          N: SCRYPT_COST,
          r: SCRYPT_BLOCK_SIZE,
          p: SCRYPT_PARALLELIZATION,
          maxmem: SCRYPT_MAX_MEMORY,
        },
        (error, derivedKey) => {
          if (error) {
            reject(error);
            return;
          }
          resolve(derivedKey);
        },
      );
    });
  }

  private pepper(): string {
    const pepper = process.env.AUTH_PEPPER;
    if (!pepper || pepper.length < 32) {
      throw new ServiceUnavailableException(
        'Authentication is not configured: AUTH_PEPPER must contain at least 32 characters.',
      );
    }
    return pepper;
  }
}
