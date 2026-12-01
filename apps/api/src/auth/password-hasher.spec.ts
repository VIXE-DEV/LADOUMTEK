import { PasswordHasher } from './password-hasher';

describe('PasswordHasher', () => {
  const previousPepper = process.env.AUTH_PEPPER;

  beforeAll(() => {
    process.env.AUTH_PEPPER = 'test-pepper-with-at-least-32-characters';
  });

  afterAll(() => {
    if (previousPepper === undefined) {
      delete process.env.AUTH_PEPPER;
    } else {
      process.env.AUTH_PEPPER = previousPepper;
    }
  });

  it('stores a salted scrypt hash and verifies only the matching PIN', async () => {
    const hasher = new PasswordHasher();
    const firstHash = await hasher.hash('012345');
    const secondHash = await hasher.hash('012345');

    expect(firstHash).not.toBe(secondHash);
    await expect(hasher.verify('012345', firstHash)).resolves.toBe(true);
    await expect(hasher.verify('012346', firstHash)).resolves.toBe(false);
    expect(firstHash).not.toContain('012345');
  });
});
