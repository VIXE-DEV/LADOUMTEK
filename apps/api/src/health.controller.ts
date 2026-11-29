import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

@ApiTags('health')
@Controller()
export class HealthController {
  @Get('health')
  @ApiOperation({ summary: 'Verifier la disponibilite de l’API' })
  @ApiResponse({ status: 200, description: 'API disponible' })
  health(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
