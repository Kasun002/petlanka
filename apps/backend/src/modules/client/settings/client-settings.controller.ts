import { Controller, Get, UseGuards } from '@nestjs/common';
import type { AppSettings } from '@petlanka/types';
import { JwtGuard } from '../../auth/guards/jwt.guard';
import { SettingsService } from '../../settings/settings.service';

@Controller({ path: 'client/settings', version: '1' })
@UseGuards(JwtGuard)
export class ClientSettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  get(): Promise<AppSettings> {
    return this.settings.get();
  }
}
