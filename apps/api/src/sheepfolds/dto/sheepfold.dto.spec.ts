import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AccountRole, SheepfoldStatus } from '../../generated/prisma/client';
import { AssignSheepfoldRoleDto, ModerateSheepfoldDto } from './sheepfold.dto';

describe('sheepfold decision DTOs', () => {
  it('accepts only explicit moderation decisions', async () => {
    const invalid = plainToInstance(ModerateSheepfoldDto, {
      status: SheepfoldStatus.PENDING,
    });
    const unknown = plainToInstance(ModerateSheepfoldDto, {
      status: 'PUBLISHED',
    });

    expect(await validate(invalid)).not.toHaveLength(0);
    expect(await validate(unknown)).not.toHaveLength(0);
    await expect(
      validate(
        plainToInstance(ModerateSheepfoldDto, {
          status: SheepfoldStatus.REJECTED,
          reason: 'Informations incomplètes',
        }),
      ),
    ).resolves.toHaveLength(0);
  });

  it('rejects unknown and non-scoped roles', async () => {
    const unknown = plainToInstance(AssignSheepfoldRoleDto, {
      accountId: '4bf764e7-a3ef-47df-a7be-f0880f3db57f',
      role: 'ADMIN_TECHNICAL',
    });
    const invalid = plainToInstance(AssignSheepfoldRoleDto, {
      accountId: '4bf764e7-a3ef-47df-a7be-f0880f3db57f',
      role: 'NOT_A_ROLE',
    });

    expect(await validate(unknown)).not.toHaveLength(0);
    expect(await validate(invalid)).not.toHaveLength(0);
    await expect(
      validate(
        plainToInstance(AssignSheepfoldRoleDto, {
          accountId: '4bf764e7-a3ef-47df-a7be-f0880f3db57f',
          role: AccountRole.VETERINARIAN,
        }),
      ),
    ).resolves.toHaveLength(0);
  });
});
