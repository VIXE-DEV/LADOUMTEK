import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateAnimalDto } from './create-animal.dto';
import { UpdateAnimalDto } from './update-animal.dto';

describe('animal DTOs', () => {
  it('trims and accepts a valid animal registration', async () => {
    const dto = plainToInstance(CreateAnimalDto, {
      earTag: '  LDM-002  ',
      sex: 'FEMALE',
      birthDate: '2024-02-29',
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
    expect(dto.earTag).toBe('LDM-002');
  });

  it('rejects invalid sex and impossible date values', async () => {
    const dto = plainToInstance(CreateAnimalDto, {
      earTag: 'LDM-003',
      sex: 'UNKNOWN',
      birthDate: '2024-02-31',
    });

    const errors = await validate(dto);

    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['sex', 'birthDate']),
    );
  });

  it('allows clearing optional fields during an update', async () => {
    const dto = plainToInstance(UpdateAnimalDto, {
      name: null,
      birthDate: null,
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
  });
});
