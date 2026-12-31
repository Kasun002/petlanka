import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { EDIT_SETTINGS_ROLES, RoleName } from '@petlanka/types';
import type { AppSettings, AuthenticatedUser } from '@petlanka/types';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtGuard } from '../../auth/guards/jwt.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { SettingsService } from '../../settings/settings.service';
import { UpdateSettingsDto } from '../../settings/update-settings.dto';

@Controller({ path: 'admin/settings', version: '1' })
@UseGuards(JwtGuard, RolesGuard)
@Roles(...Object.values(RoleName))
export class AdminSettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  get(): Promise<AppSettings> {
    return this.settings.get();
  }

  @Put()
  @Roles(...EDIT_SETTINGS_ROLES)
  save(
    @CurrentUser() admin: AuthenticatedUser,
    @Body() body: UpdateSettingsDto,
  ): Promise<AppSettings> {
    return this.settings.save(admin.id, body);
  }
}
