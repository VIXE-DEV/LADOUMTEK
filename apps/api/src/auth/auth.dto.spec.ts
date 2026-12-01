import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RegisterAccountDto } from './dto/register-account.dto';

describe('RegisterAccountDto', () => {
  const validInput = {
    username: 'eleveur.1',
    password: '012345',
    name: 'Diallo',
    firstNames: 'Aminata',
    address: 'Dakar',
    phone: '+221700000000',
    email: 'aminata@example.test',
    professionalSituation: 'Éleveuse',
    breederStatus: 'AMATEUR',
  };

  it('accepts the full registration profile', async () => {
    const dto = plainToInstance(RegisterAccountDto, validInput);
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it('rejects non-numeric or non-six-digit passwords and invalid usernames', async () => {
    const dto = plainToInstance(RegisterAccountDto, {
      ...validInput,
      username: 'a',
      password: '12345x',
    });
    const errors = await validate(dto);
    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['username', 'password']),
    );
  });
});
